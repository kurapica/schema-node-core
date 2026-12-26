import { ArrayType } from "../../array/runtime";
import { DataNode } from "../../value/node";
import { FunctionType } from "../runtime";
import { Observable, type Observer } from "../../../utility/observable";
import { SystemReflectType } from "../../../function/reflect/type";
import { FuncCallVarNode } from "./funcCallVarNode";
import { _LS, splitString } from "../../../utility";
import { buildFuncCall, type CallArg, type FuncCall } from "../type";
import { Display } from "../../../property/common/display";
import { ReadOnly } from "../../../property/common/readOnly";
import { AccessEntryConsumer } from "../../string/property/accessEntryConsumer";

import type { IPropertyProvider, IRelation, IValueAccess, ValueAccessFactory } from "../../../interface";
import type { LocaleString } from "../../../struct/localeString/type";
import type { StructNode } from "../../struct/node";
import type { StructType } from "../../struct/runtime";
import type { FuncArgType } from "../runtime";

import { NS_SYSTEM_SCHEMA_REFLECT_TYPE, NODE_SELF, ARRAY_ELEMENT } from "../../../utility/constant";
import { EntrySource } from "../../../property/core/entrySource";
import { EntrySourceProvider } from "../../../property/core/entrySourceProvider";
import { getNodeType } from "../../../runtime";
import { CollectionAccess } from "../property/collectionAccess";

/** The function expression arguments data node */
export class FuncCallArgsNode extends DataNode implements Iterable<StructNode> {
  private _args: StructNode[] = [];
  private _varArg: FuncCallVarNode | undefined;

  private _initData: CallArg[] | undefined;
  private _argType: StructType
  private _argCountOb?: Observable<[IValueAccess, number]>;
  private _preColIdx: number = -1;
  private _funcArgs: FuncArgType[] = [];
  private _enableCollection = false;
  private _relations: IRelation[] = [];

  constructor(type: ArrayType, value: unknown, parent?: IValueAccess, ...propProviders: IPropertyProvider[]) {
    super(type, undefined, parent, ...propProviders);
    this._argType = type.element as StructType;
    this._initData = value as CallArg[] ?? []; // waiting parent
  }

  override dispose() {
    this._argCountOb?.dispose();
    delete this._argCountOb;

    this._args.forEach(e => e.dispose());
    this._args = [];

    this._varArg?.dispose();
    this._varArg = undefined;

    super.dispose();
  }

  // #region ── Method ────────────────────────────────────────────────────────

  /** Function X ApplyMode => Arguments. */
  bindingArguments(args: FuncArgType[], enableCollectionSelect = false, relations?: IRelation[]) {
    this._funcArgs = args;
    this._enableCollection = enableCollectionSelect;
    this._relations = relations ?? [];
    this.rebuildArgs();
  }

  // #endregion

  // #region ── Value Access ───────────────────────────────────────────────

  override get isEmpty() {
    return this._args.length == 0 && (this._varArg?.isEmpty ?? true);
  }

  override setValue(value: unknown, confirm?: boolean) {
    this._initData = value as CallArg[] ?? [];
    this.rebuildArgs();
  }

  override getValue(): unknown {
    if (this._initData) return this._initData;

    const result: CallArg[] = this._args.map(e => e.getValue() as CallArg);
    if (this._varArg) result.push(...this._varArg.getValue() as CallArg[]);

    return result;
  }

  override get submitValue() {
    if (this._initData) return this._initData;

    const result: CallArg[] = this._args.map(e => e.submitValue as CallArg);
    if (this._varArg) result.push(...this._varArg.submitValue as CallArg[]);

    return result;
  }

  override get changed() { return this._args.some(e => e.changed) || this._varArg?.changed || false; }

  override get isValid() { return this._args.every(e => e.isValid) && (this._varArg?.isValid ?? true); }

  override get error() { return this._args.find(e => e.error)?.error ?? this._varArg?.error; }

  override *getErrorNodes() {
    for(let e of this._args) 
      yield* e.getErrorNodes();
    if (this._varArg)
      yield* this._varArg.getErrorNodes();
  }

  override confirm(): void {
    this._args.forEach(e => e.confirm());
    this._varArg?.confirm();
  }

  // #endregion

  // #region ── Args Changed ───────────────────────────────────────────────

  /** Subscribe the array item change and return the function for un-subsribe, normally for element subscribe previous nodes */
  subscribeArgs(func: Observer<[IValueAccess, number]>, immediate?: boolean): Function {
    this._argCountOb ??= new Observable();
    const sub = this._argCountOb.subscribe(func);
    if (immediate) func(this, this.length);
    return sub;
  }

  /** Publish the array item change */
  onNextArgs() {
    this._argCountOb?.onNext(this, this.length);
  }

  // #endregion

  // #region ── Path Navigation ───────────────────────────────────────────────

  // special for argument choice
  override getAccessValue(path: string, node?: IValueAccess): IValueAccess | undefined {
    const g = super.getAccessValue(path, node);
    if (g) return g;

    if (!path?.length) return undefined;
    path = path.toLowerCase();

    const paths = splitString(path, '.', 2);
    if (paths[0] == ARRAY_ELEMENT) {
      let item = node;
      while (item && item.parent != this)
        item = item.parent;
      return paths.length == 1 ? item : item?.getAccessValue(paths[1]);
    }

    const arg = this.at(paths[0]);
    if (arg) {
      if (arg instanceof FuncCallVarNode) 
        return paths.length == 1 ? arg : undefined; // only support direct access for variadic argument
      return paths.length == 1 ? arg : arg.getAccessValue(paths[1]);
    }
    return this.parent?.getAccessValue(path); // use parent access for default like FUNC_RETURN, maybe changed later
  }

  // #endregion

  // #region ── Iterable ───────────────────────────────────────────────────────

  private *_getArgs(): Generator<StructNode> {
    yield* this._args;
    if (this._varArg)
      yield* this._varArg;
  }

  /** Gets the arguments & variadic argument */
  [Symbol.iterator](): Iterator<StructNode> { return this._getArgs(); }

  /** Gets the length of the arguments */
  get length(): number { return this._args.length + (this._varArg?.length ?? 0); }

  /** Gets the argument at the given index */
  at(index: number | string): DataNode | undefined {
    if (typeof index === 'number') return index >= this._args.length ? this._varArg?.at(index - this._args.length) : this._args[index];
    return this._args.find(e => e.name?.toLowerCase() == index.toLowerCase()) 
      ?? (this._varArg?.name?.toLowerCase() == index.toLowerCase() ? this._varArg : undefined);
  }

  /** Gets the variadic argument */
  get variadicArg(): FuncCallVarNode | undefined { return this._varArg; }

  // #endregion

  // #region ── Utility ───────────────────────────────────────────────────────

  /** Add a new element to the array */
  private addRow(data: unknown, propertyProvider: IPropertyProvider, factory?: ValueAccessFactory): StructNode | undefined {
    const node = factory 
      ? new factory(this._argType, data, this, propertyProvider, ...this.propertyProviders) as StructNode 
      : this._argType.create(data, this, propertyProvider, ...this.propertyProviders) as StructNode;
    if (!node) return undefined;

    this._args.push(node);
    node.applyPropertyEffects();
    return node;
  }

  /** Rebuild the arguments */
  private async rebuildArgs() {
    const data: CallArg[] = this._initData ?? this.submitValue as CallArg[];
    let readonly = false;
    let node: DataNode = this;
    while (node && !node.readonly && node.parent instanceof DataNode)
      node = node.parent;
    readonly = node?.readonly ?? false;

    this._args.forEach(e => e.dispose());
    this._args = [];

    this._varArg?.dispose();
    this._varArg = undefined;

    this._preColIdx = -1;

    // waiting for the function binding, the initial data is kept as is
    if (!this._funcArgs.length) return;
    delete this._initData;

    super.setValue(data);

    // refresh the arguments
    // entry source provider
    let defineNode: IValueAccess | undefined = this;
    while (defineNode && !defineNode.getPropertyValue(EntrySourceProvider)) defineNode = defineNode.parent;

    // replace entry source
    let replaceEntrySource: FuncCall | undefined = undefined;
    if (defineNode){
      const entrySource = defineNode.getPropertyValue(EntrySourceProvider) as FuncCall;
      const func = entrySource.func;
      const funcType = func ? await getNodeType(func) as FunctionType : undefined;
      const collectAccess = funcType?.args?.findIndex(a => a.getPropertyValue(CollectionAccess) == true) ?? -1;
      if (collectAccess >= 0)
        replaceEntrySource = { mode: entrySource.mode, func: entrySource.func, args: entrySource.args.map((a, i) => i == collectAccess ? { type: a.type, value: true } : a) };
    }

    for (let i = 0; i < this._funcArgs.length; i++)
    {
      const arg = this._funcArgs[i];
      if (arg.variadic)
      {
        const adata = data.slice(i);
        const argName = arg.getPropertyValue<LocaleString>(Display) ?? _LS(arg.name);
        if (!adata.length && !readonly) adata.push({ name: argName, type: arg.type?.name });
        adata.forEach(a => { a.type = arg.type?.name; a.name = argName; });
        const node = new FuncCallVarNode(this._argType, adata, this, arg);
        if (readonly)
          node.setPropertyValue(ReadOnly, true);
        else {
          node.recordSubscription(node.subscribeArgs(() => this.onNextArgs()));
          node.recordSubscription(node.subscribe(this.writeBackRawValue));
        }
        this._varArg = node;
        node.setCollectionSelectable(this._enableCollection, this._enableCollection);
        if (this._enableCollection)
          node.recordSubscription(node.subscribe(() => this.refreshArgTypes()));
        break; // variadic arguments are the last
      }
      else
      {
        const argName = arg.getPropertyValue<LocaleString>(Display) ?? _LS(arg.name);
        const adata = typeof data[i] === 'object' ? { ...data[i], name: argName, type: arg.type?.name } : { name: argName, type: arg.type?.name };
        const node = this.addRow(adata, arg)!;

        if (readonly)
          node.setPropertyValue(ReadOnly, true);
        else { 
          node.recordSubscription(node.subscribe(this.writeBackRawValue));
          if (this._enableCollection) {
            if (defineNode) node.getAccessValue('source')!.setPropertyValue(EntrySource, replaceEntrySource, defineNode);
            node.getAccessValue('source')!.setPropertyValue(AccessEntryConsumer, buildFuncCall(`${NS_SYSTEM_SCHEMA_REFLECT_TYPE}.isassignableto`, NODE_SELF, true, `@${ARRAY_ELEMENT}.type`), node.parent);
            node.recordSubscription(node.subscribe(() => this.refreshArgTypes()));
          }
        }
      }
    }

    // attach the function relations
    for (const e of this._args) this.applyFuncRelations(e);
    if (this._varArg) this.applyFuncRelations(this._varArg);

    this.onNextArgs();
  }

  private applyFuncRelations(arg: DataNode){
    const n = arg.name?.toLowerCase() ?? '';
    if (!n || !this._relations.length) return;
    const r = this._relations.filter(r => r.target.toLowerCase() == n || r.target.toLowerCase().startsWith(`${n}.`));
    if (r.length) arg.attachRelations([{ owner: this, relations: r }]);
  }

  /** Refresh the argument types */
  private async refreshArgTypes() {
    let colIdx = -1;

    // entry source provider
    let defineNode: IValueAccess | undefined = this;
    while (defineNode && !defineNode.getPropertyValue(EntrySourceProvider)) defineNode = defineNode.parent;

    // replace entry source
    let replaceEntrySource: FuncCall | undefined = undefined;
    if (defineNode){
      const entrySource = defineNode.getPropertyValue(EntrySourceProvider) as FuncCall;
      const func = entrySource.func;
      const funcType = func ? await getNodeType(func) as FunctionType : undefined;
      const collectAccess = funcType?.args?.findIndex(a => a.getPropertyValue(CollectionAccess) == true) ?? -1;
      if (collectAccess >= 0)
        replaceEntrySource = { mode: entrySource.mode, func: entrySource.func, args: entrySource.args.map((a, i) => i == collectAccess ? { type: a.type, value: true } : a) };
    }

    for (let i = 0; i < this._args.length; i++) {
      const e = this._args[i];
      const type = (e.rawValue! as any)?.type;
      const source = (e.rawValue! as any)?.sourceType;
      if (source && type && source !== type)
      {
        if (await SystemReflectType.isassignableto(source, false, type))
          continue;
        if (await SystemReflectType.isassignableto(source, true, type))
        {
          colIdx = i;
          break;
        }
      }
    }
    if (colIdx < 0 && this._varArg?.length)
    {
      const e = this._varArg.at(0)!;
      const type = (e.rawValue! as any)?.type;
      const source = (e.rawValue! as any)?.sourceType;
      if (source && type && source !== type)
      {
        if (!await SystemReflectType.isassignableto(source, false, type) && await SystemReflectType.isassignableto(source, true, type))
          colIdx = this._args.length;
      }
    }
    if (colIdx != this._preColIdx)
    {
      for (let i = 0; i < this._args.length; i++)
      {
        const node = this._args[i];
        if (defineNode) node.getAccessValue('source')!.setPropertyValue(EntrySource, colIdx < 0 || colIdx == i ? replaceEntrySource : undefined, defineNode);
        node.getAccessValue('source')!.setPropertyValue(AccessEntryConsumer, colIdx < 0 || colIdx == i ? buildFuncCall(`${NS_SYSTEM_SCHEMA_REFLECT_TYPE}.isassignableto`, NODE_SELF, true, `@${ARRAY_ELEMENT}.type`) : undefined, node.parent);
      }
      this._preColIdx = colIdx;
      if (colIdx >= 0 && colIdx < this._args.length)
        this._varArg?.setCollectionSelectable(this._enableCollection, false);
      else if (colIdx < 0)
        this._varArg?.setCollectionSelectable(this._enableCollection, true);
    }
  }

  /** Write back the raw value to the array of arguments */
  private writeBackRawValue = (element: IValueAccess, value: unknown) => {
    const arr = this.rawValue as unknown[];
    if (!Array.isArray(arr)) return;

    const idx = this._args.indexOf(element as StructNode);
    if (idx >= 0) {
      arr[idx] = value;
      this.onNext();
    }
    else if (this._varArg == element && Array.isArray(value))
    {
      arr.splice(this._args.length, Math.max(0, arr.length - this._args.length), ...value);
      this.onNext();
    }
  }

  // #endregion
}
