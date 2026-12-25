import { Disable } from "../../property/common/disable";
import { combineProperties, getPropertyValue } from "../../property/propertyOwner";
import { deepClone, generateGuid, isEqual, isNull } from "../../utility/toolset";

import type { Entry, EntryAccess } from "./type";

import { SCHEMA_KIND_NODE_ENTRY } from "../../utility/constant";

/** The runtime entry  */
export class EntryType<T> implements Entry<T> {
  readonly id = generateGuid();

  /** The value of the entry */
  value!: T;

  /** Has children entries */
  hasChildren: boolean = false;

  /** The entry as a plain object */
  private _entry?: Entry<T>;

  /** The children entries of the entry */
  private _children?: EntryType<T>[];

  /** The parent of the enum value */
  private _parent?: EntryType<T>;

  /** The value map */
  private _valueMaps?: Map<string, EntryType<T>>;

  /** The white list mask of the entry */
  private _whiteList?: T[];

  /** The entry is root */
  get isRoot() { return !this._parent };

  /** The entry is fully loaded */
  private _isFullyLoaded?: boolean;
  get isFullyLoaded() { return this._isFullyLoaded ?? false }

  /** The entry is disabled */
  get disabled() { return getPropertyValue(this._entry, Disable) ?? false }

  /** Gets the entry as a plain object */
  get entry(): Entry<T> {
    const entry = { value: this.value, hasChildren: this.hasChildren };
    combineProperties(entry, this._entry, SCHEMA_KIND_NODE_ENTRY);
    return entry;
  }

  /** Gets the full entry with children entries */
  get fullEntry(): Entry<T> {
    const entry = this.entry;
    entry.children = this._children?.map(c => c.fullEntry);
    return entry;
  }

  /** Gets the child entry by value */
  getEntry(value: T | null | undefined): EntryType<T> | undefined {
    const entry = isNull(value) ? (this.isRoot ? this : undefined) : (this.isRoot && isEqual(value, this.value) ? this : this._valueMaps?.get(`${value!}`.toLowerCase()));
    return entry && this.isDescendant(entry) ? entry : undefined;
  }

  /** Gets the entry access list if fully loaded */
  getAccessList(value: T | null | undefined): EntryAccess<T>[] | undefined {
    let entry: EntryType<T> | undefined = isNull(value) ? this : this.getEntry(value);
    if (!entry || entry.hasChildren && !entry._children?.length) return undefined;

    // build entry access list
    const accesses: EntryAccess<T>[] = [];
    let inBranch = false;
    let preEntry: Entry<T> | undefined = undefined;
    while (entry)
    {
      const rentry = !entry.isRoot ? entry.entry : undefined;
      const children = entry._children?.length
        ? (this._whiteList?.length && entry._children.some(c => this._whiteList!.includes(c.value))
          ? entry._children.filter(c => this._whiteList!.includes(c.value)).map(c => c.entry)
          : entry._children.map(c => c.entry))
        : undefined;

      if (preEntry && !preEntry.hasChildren)
      {
        const e = children?.find(c => c.value == preEntry!.value);
        if (e) e.hasChildren = false;
      }

      if (!children?.length && rentry?.hasChildren) rentry.hasChildren = false;
      accesses.unshift({ entry: rentry, children: children });
      if (entry == this)
      {
        inBranch = true;
        break;
      }
      preEntry = rentry;
      entry = entry._parent;
    }
    if (!inBranch) return undefined;
    return accesses;
  }

  /** Save the access list */
  saveAccessList(accesses: EntryAccess<T>[]): void
  {
    if (!accesses?.length) return;
    this._valueMaps ??= new Map();
    let root: EntryType<T> | undefined = this;

    for(let current of accesses)
    {
      root = root?.getEntry(current.entry?.value);
      if (!root) return;

      let child = current.children ?? [];
      if (child && !Array.isArray(child)) 
        child = Array.from(child as Iterable<Entry<T>>) ?? [];

      // replace
      root._children?.forEach(c => c.unregister());
      root._children = this.genChildren(root, child);
      if (root._children?.length) root.hasChildren = true;
    }

    // update load state
    while (root._parent) root = root?._parent;
    root.updateLoadState();
  }

  /** Update the children without delete their children */
  updateChildren(children: Entry<T>[]): void{
    this.unregister(true);
    children = deepClone(children);
    children.forEach(c => c.children = undefined);
    const oldChildren = this._children;
    this._children = this.genChildren(this, children, true);
    console.log(this._children)
    this._children?.forEach(c => {
      const old = oldChildren?.find(o => o.value == c.value);
      if (old) {
        c._children = old._children;
        c.hasChildren = old.hasChildren;
      }
    })
    this.register();
    if (this._children?.length) this.hasChildren = true;
  }

  /** Use white list */
  useWhiteList(whiteList: T[]): void { this._whiteList = whiteList; }

  /** Whether the given entry is a descendant */
  isDescendant(desc: EntryType<T>): boolean {
    let inWhiteList = !this._whiteList?.length || this._whiteList?.includes(desc.value);
    let isDesc = desc === this;
    while (!(inWhiteList && isDesc) && desc._parent)
    {
      desc = desc._parent;
      inWhiteList ||= this._whiteList?.includes(desc.value) ?? false;
      isDesc ||= desc === this;
    }
    return isDesc && inWhiteList;
  }

  /** Drop the children entries */
  dropChildren(): void {
    this._children?.forEach(c => c.unregister());
    this._children = undefined;
    this.hasChildren = false;
  }

  /** Drop the entry */
  drop(): void {
    if (this._parent) {
      this._parent._children = this._parent._children?.filter(c => c !== this);
      if (!this._parent._children?.length)
      {
        if (this._parent.disabled)
          this._parent.drop();
        else
          this._parent.dropChildren();
      }
    }
    this.unregister();
  }

  /** Refresh the loading state */
  private updateLoadState(): void {
    if (this._children?.length)
    {
      for (let child of this._children)
        child.updateLoadState();
      this._isFullyLoaded = !this._children.some(c => !c.isFullyLoaded);
    }
    else
    {
      this._isFullyLoaded = !this.hasChildren;
    }
  }

  /** remove this from value map */
  private unregister(noclean = false): void  {
    this._children?.forEach(c => c.unregister());
    this._valueMaps?.delete(`${this.value}`.toLowerCase());
    if (noclean) return;
    delete this._valueMaps;
    delete this._parent;
  }

  /** register this to the value map */
  private register(): void {
    this._valueMaps?.set(`${this.value}`.toLowerCase(), this);
    this._children?.forEach(c => {
      c._valueMaps = this._valueMaps;
      c._parent = this;
      c.register();
    })
  }

  /** Generate children entries */
  private genChildren(root: EntryType<T>, entries: Entry<T>[], inner = false): EntryType<T>[] | undefined  {
    return entries?.map(c => {
      const entry = new EntryType<T>();
      entry.value = c.value;
      entry.hasChildren = c.hasChildren ?? false;
      entry._entry = c;
      entry._parent = root;
      entry._valueMaps = this._valueMaps;
      entry._children = root?._children?.find(e => isEqual(c.value, e.value))?._children;
      if (!entry._children?.length)
        entry._children = c.children?.length ? this.genChildren(entry, c.children!, true) : undefined;
      if(!inner) entry.register();
      return entry;
    })
  }
}