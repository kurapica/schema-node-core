import { Meta } from '../../attribute/meta';
import { OfNodeKind } from '../../property/core/ofNodeKind';
import { SchemaType } from '../../property/core/schemaType';
import { Return } from '../../schema/function/property/return';
import { ArgName } from '../../schema/function/property/argName';
import { Variadic } from '../../schema/function/property/variadic';
import { Require } from '../../property/common/require';
import { Display } from '../../property/common/display';
import { getPropertyValue, setPropertyValue } from '../../property/propertyOwner';
import { _LS } from '../../utility/locale';
import { combinePaths } from '../../utility/toolset';
import { getNodeType } from '../../runtime/context';
import { FunctionType } from '../../schema/function/runtime';
import { ValueType } from '../../schema/value/runtime';
import { ArrayType } from '../../schema/array/runtime';
import { BoolType } from '../../schema/bool';
import { IntType } from '../../schema/int/runtime';
import { DecimalType } from '../../schema/decimal/runtime';
import { ApplyMode } from '../../enum/applyMode/type';
import { EntryRoot } from '../../property/core/entrySource';

import type { EntryAccess, Entry } from '../../struct/entry/type';
import type { FuncArg, FuncExp } from '../../schema/function/type';

import { NODE_KIND_FUNCTION, NS_SYSTEM_SCHEMA_REFLECT_FUNC, NS_SYSTEM_BOOL, NS_SYSTEM_SCHEMA_FUNC_TYPE, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE, NS_SYSTEM_SCHEMA_NODE_TYPE, NS_SYSTEM_ENTRYS, NS_SYSTEM_LIST, NS_SYSTEM_SCHEMA_FUNC, NS_SYSTEM_ENTRY_ACCESS, NS_SYSTEM_STRING, NODE_KIND_STRUCT, NS_SYSTEM_OBJECT, NODE_KIND_ARRAY } from '../../utility/constant';
import { StructType } from '../../schema/struct/runtime';
import { CollectionAccess } from '../../schema/function/property/collectionAccess';


@Meta(OfNodeKind, NODE_KIND_FUNCTION)
@Meta(SchemaType, NS_SYSTEM_SCHEMA_REFLECT_FUNC)
export class SystemReflectFunction {
  /** Checks if the function type's return type match the given type */
  @Meta(Return, NS_SYSTEM_BOOL)
  static async withreturn(
    @Meta(ArgName, 'func')
    @Meta(SchemaType, NS_SYSTEM_SCHEMA_FUNC_TYPE)
    @Meta(Require, true)
    func: string,

    @Meta(ArgName, 'type')
    @Meta(SchemaType, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
    type: string,

    @Meta(ArgName, 'matchArrayElement')
    @Meta(SchemaType, NS_SYSTEM_BOOL)
    matchArrayElement: boolean = false,
  ): Promise<boolean> {
    if (!type?.length) return true;
    const nodeType = !func ? undefined : await getNodeType(func) as FunctionType | undefined;
    if (!nodeType?.returnType) return false;
    const returnType = !type ? undefined : await getNodeType(type) as ValueType | undefined;
    if (!returnType) return true;

    if (nodeType.returnType.isAssignableTo(returnType)) return true;

    if (matchArrayElement && returnType instanceof ArrayType && returnType.element)
      return nodeType.returnType.isAssignableTo(returnType.element);
    
    return false;
  }

  /** Checks if the function type's argument match the given types */
  @Meta(Return, NS_SYSTEM_BOOL)
  static async withargs(
    @Meta(ArgName, 'func')
    @Meta(SchemaType, NS_SYSTEM_SCHEMA_NODE_TYPE)
    @Meta(Require, true)
    func: string,

    @Meta(ArgName, 'args')
    @Meta(SchemaType, `${NS_SYSTEM_ENTRYS}<${NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE}>`)
    @Meta(Variadic, true)
    ...args: string[]
  ): Promise<boolean> {
    const funcType = !func ? undefined : await getNodeType(func) as FunctionType | undefined;
    if (!funcType || args.length !== funcType.args.length) return false;
    
    for (let i = 0; i < args.length; i++) {
      const argType = !args[i] ? undefined : await getNodeType(args[i]) as ValueType | undefined;
      if (!argType) return false;
      
      const funcArgType = funcType.args.at(i)!.type;
      if (!funcArgType || !funcArgType.isAssignableTo(argType)) return false;
    }
    
    return true;
  }

  /** Gets the sub entries of the struct fields */
  @Meta(Return, `${NS_SYSTEM_LIST}<${NS_SYSTEM_ENTRY_ACCESS}<${NS_SYSTEM_STRING}>>`)
  static async getaccessentries(
    @Meta(ArgName, 'args')
    @Meta(SchemaType, `${NS_SYSTEM_SCHEMA_FUNC}.args`)
    @Meta(Require, true)
    args?: FuncArg[],

    @Meta(ArgName, 'exps')
    @Meta(SchemaType, `${NS_SYSTEM_SCHEMA_FUNC}.exps`)
    @Meta(Require, true)
    exps?: FuncExp[],

    @Meta(ArgName, 'isCollection')
    @Meta(SchemaType, NS_SYSTEM_BOOL)
    @Meta(CollectionAccess, true)
    isCollection?: boolean,

    @Meta(ArgName, 'path')
    @Meta(SchemaType, NS_SYSTEM_STRING)
    path?: string,

    @Meta(ArgName, 'root')
    @Meta(SchemaType, NS_SYSTEM_STRING)
    @Meta(EntryRoot, true)
    root?: string,
  ): Promise<EntryAccess<string>[]> {
    path = path?.toLowerCase() ?? '';
    root = root?.toLowerCase() ?? '';
    if (path && root && path !== root && !path.startsWith(`${root}.`)) return [];

    // first
    const first: Entry<string>[] = [];
    let curr: Entry<string> | undefined;
    let valueType: ValueType | undefined;

    // args
    for (let a of args ?? [])
    {
      if (!a.name || !a.type) continue;
      let ftype = await getNodeType(a.type) as ValueType;
      if (!ftype) continue;

      /** If the argument is variadic, then the type is the array type */
      if (getPropertyValue(a, Variadic) && !(ftype instanceof ArrayType)){
        ftype = ftype.arrayType ?? await getNodeType(`${NS_SYSTEM_LIST}<${a.type}>`) as ValueType;
        if (!ftype) continue;
      }

      const entry: Entry<string> = { value: a.name, hasChildren: (isCollection || ftype.kind !== NODE_KIND_ARRAY) && ftype.hasAccessEntries };
      setPropertyValue(entry, Display, getPropertyValue(a, Display) ?? _LS(a.name));
      first.push(entry);
      if (!curr && path && (path === a.name.toLowerCase() || path.startsWith(`${a.name.toLowerCase()}.`))) {
        curr = entry;
        valueType = ftype;
        if (isCollection && ftype instanceof ArrayType) valueType = ftype.element;
      }
    }

    // exps
    for(let e of exps ?? [])
    {
      if (!e.name || !e.return) continue;
      const ftype = await getNodeType(e.return) as ValueType;
      if (!ftype) continue;
      const entry: Entry<string> = { value: e.name, hasChildren: (isCollection || ftype.kind !== NODE_KIND_ARRAY) && ftype.hasAccessEntries };
      setPropertyValue(entry, Display, getPropertyValue(e, Display) ?? _LS(e.name));
      first.push(entry);
      if (!curr && path && (path === e.name.toLowerCase() || path.startsWith(`${e.name.toLowerCase()}.`))) {
        curr = entry;
        valueType = ftype;
        if (isCollection && ftype instanceof ArrayType) valueType = ftype.element;
      }
    }

    const result: EntryAccess<string>[] = [ { children: first } ];
    while (valueType)
    {
      const accessEntry: EntryAccess<string> = {};
      const accesses = curr!.hasChildren ? valueType.getAccessEntries() : [];
      if (curr)
      {
        accessEntry.entry = setPropertyValue(
          { value: curr.value, hasChildren: accesses.length > 0 },
          Display,
          getPropertyValue(curr, Display)
        );
      }
      accessEntry.children = accesses;

      // check next part
      let next: ValueType | undefined;
      let nextcurr = curr;
      for (const a of accesses)
      {
        const n = a.value;
        const nvtype = valueType.getAccessValueType(n);
        if (curr) a.value = combinePaths(curr.value, n);
        if (nvtype?.kind === NODE_KIND_ARRAY) a.hasChildren = false;
        if (path && (path === a.value || path.startsWith(a.value + '.')))
        {
          next = nvtype;
          nextcurr = a;
        }
      }
      result.push(accessEntry);
      valueType = next;
      curr = nextcurr;
    }

    // cut
    return root ? result.filter(e => (e.entry?.value?.length ?? 0) >= root.length) : result;
  }

  /** Gets the value type of the struct field */
  @Meta(Return, NS_SYSTEM_STRING)
  static async getaccessvaluetype(
    @Meta(ArgName, 'args')
    @Meta(SchemaType, `${NS_SYSTEM_SCHEMA_FUNC}.args`)
    @Meta(Require, true)
    args: FuncArg[],

    @Meta(ArgName, 'exps')
    @Meta(SchemaType, `${NS_SYSTEM_SCHEMA_FUNC}.exps`)
    @Meta(Require, true)
    exps: FuncExp[],

    @Meta(ArgName, 'path')
    @Meta(SchemaType, NS_SYSTEM_STRING)
    path: string
  ): Promise<string | undefined> {
    path = path?.toLowerCase();
    if (!path) return undefined;
    const paths = path.split('.');
    const fieldName = paths[0];
    const type = args?.find(a => a.name.toLowerCase() === fieldName)?.type ?? exps?.find(e => e.name.toLowerCase() === fieldName)?.return;
    let valueType = type ? await getNodeType(type) as ValueType : undefined;
    for (let i = 1; i < paths.length; i++)
    {
      if (!valueType) return undefined;
      if (valueType instanceof ArrayType) valueType = valueType.element;
      valueType = valueType?.getAccessValueType(paths[i]) as ValueType;
    }
    return valueType?.name;
  }

  /** Get the apply modes for the given retunr type */
  @Meta(Return, `${NS_SYSTEM_LIST}<${NS_SYSTEM_SCHEMA_FUNC}.applymode>`)
  static async getapplymodes(
    @Meta(ArgName, 'type')
    @Meta(SchemaType, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
    @Meta(Require, true)
    type: string
  ): Promise<ApplyMode[]> {
    var returnType = type ? await getNodeType(type) as ValueType : undefined;
    if (!returnType) return [];
    if (returnType instanceof ArrayType) return [ApplyMode.Call, ApplyMode.Filter, ApplyMode.Map];
    if (returnType instanceof BoolType) return [ApplyMode.Call, ApplyMode.All, ApplyMode.Any];
    if (returnType instanceof IntType) return [ApplyMode.Call, ApplyMode.Count, ApplyMode.Reduce];
    if (returnType instanceof DecimalType) return [ApplyMode.Call, ApplyMode.Reduce];
    return [ApplyMode.Call, ApplyMode.First, ApplyMode.Last, ApplyMode.Reduce];
  }

  /** Get the expected function return type for the given exp return type */
  @Meta(Return, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
  static async getexpectreturn(
    @Meta(ArgName, 'type')
    @Meta(SchemaType, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
    @Meta(Require, true)
    type: string,

    @Meta(ArgName, 'expType')
    @Meta(SchemaType, `${NS_SYSTEM_SCHEMA_FUNC}.exptype`)
    expType: ApplyMode,
  ): Promise<string | undefined> {
    const valueType = !type ? undefined : await getNodeType(type) as ValueType | undefined;
    if (!valueType) return undefined;
    switch(expType){
      case ApplyMode.Call:
      case ApplyMode.Reduce:
        return valueType.name;
      case ApplyMode.Map:
        return valueType instanceof ArrayType ? valueType.element?.name : valueType.name;
      case ApplyMode.First:
      case ApplyMode.Last:
      case ApplyMode.Filter:
      case ApplyMode.Count:
      case ApplyMode.All:
      case ApplyMode.Any:
        return NS_SYSTEM_BOOL;
      default:
        return undefined;
    }
  }

  /** Gets the simple type for argument value type */
  @Meta(Return, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
  static async getvaluetype(
    @Meta(ArgName, 'type')
    @Meta(SchemaType, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
    @Meta(Require, true)
    type: string
  ): Promise<string | undefined> {
    const valueType = await getNodeType(type) as ValueType | undefined;
    const eleType = valueType instanceof ArrayType ? valueType.element : valueType;
    return eleType?.kind != NODE_KIND_STRUCT ? valueType?.name : NS_SYSTEM_OBJECT;
  }

  /** Gets the sub entries of the struct fields */
  @Meta(Return, `${NS_SYSTEM_LIST}<${NS_SYSTEM_ENTRY_ACCESS}<${NS_SYSTEM_STRING}>>`)
  static async getreturnfields(
    @Meta(ArgName, 'type')
    @Meta(SchemaType, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
    @Meta(Require, true)
    type: string,

    @Meta(ArgName, 'args')
    @Meta(SchemaType, `${NS_SYSTEM_SCHEMA_FUNC}.args`)
    @Meta(Require, true)
    args?: FuncArg[],

    @Meta(ArgName, 'exps')
    @Meta(SchemaType, `${NS_SYSTEM_SCHEMA_FUNC}.exps`)
    @Meta(Require, true)
    exps?: FuncExp[],
  ): Promise<EntryAccess<string>[]> {
    let valueType = await getNodeType(type) as ValueType | undefined;
    if (!(valueType && valueType instanceof StructType)) return [];
    return [
      {
        children: Array.from(valueType.getFields()
          .filter(f => !f.displayOnly && !args?.some(a => a.name.toLowerCase() === f.name.toLowerCase()) && !exps?.some(e => e.name.toLowerCase() === f.name.toLowerCase())))
          .map(f => ({ value: f.name, display: f.getPropertyValue(Display) ?? f.name }))
      }
    ]
  }

  /** Gets the type of the return field */
  @Meta(Return, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
  static async getreturnfieldtype(
    @Meta(ArgName, 'type')
    @Meta(SchemaType, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
    @Meta(Require, true)
    type: string,

    @Meta(ArgName, 'field')
    @Meta(SchemaType, NS_SYSTEM_STRING)
    field: string
  ): Promise<string | undefined> {
    let valueType = type ? await getNodeType(type) as ValueType | undefined : undefined;
    if (!valueType || !field) return undefined;
    if (valueType instanceof ArrayType) valueType = valueType.element;
    if (!(valueType && valueType instanceof StructType)) return undefined;
    return valueType.getField(field)?.type?.name ?? undefined;
  }
}
