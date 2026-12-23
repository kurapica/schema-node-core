import { debounce, deepClone, isEmpty } from "../../utility/toolset";
import { FunctionType } from "../../schema/function/runtime";
import { isArrayAccessNode } from "../../schema/array/type";
import { getPropertyValue } from "../../property/propertyOwner";
import { getNodeType } from "../../runtime/context";
import { ApplyMode } from "../../enum/applyMode/type";

import type { IRelationProcess } from "../../schema/relation/interface";
import type { IErrorProvider, IValueAccess, IRelation } from "../../interface";
import type { CallArg } from "../../schema/function/type";
import type { RelationSchema } from "../../schema/relation/type";
import type { FuncCall } from '../../schema/function/type';
import { logger } from "../../utility/logger";
import { DEBOUNCE_TIME } from "../../utility";

/** The call relation process */
export class CallProcess implements IRelationProcess, IErrorProvider {
  /** The function call settings */
  private _call?: FuncCall;
  private _error?: string;
  private _func?: FunctionType;

  /** The function */
  get func() { return this._func }

  /** The arguments */
  get args(): CallArg[] { return deepClone(this._call?.args || []); }

  /** The error */
  get error() { return this._error }

  async load(schema: RelationSchema, threadId?: string) {
    this._call = getPropertyValue<FuncCall>(schema, 'call');
    this._func = this._call?.func ? await getNodeType(this._call.func, undefined, undefined, undefined, threadId) as FunctionType : undefined;
    if (!this._func)
      this._error = 'RELATION_FUNC_NOT_EXIST'; // @TODO: handle error later
  }

  attach(relation: IRelation, owner: IValueAccess, target: IValueAccess): void {
    if (!this._func) return;
    const handler = debounce(async (): Promise<void> => await relation.process(owner, target), DEBOUNCE_TIME);

    // Subscribe the source node for data changes
    this._call!.args?.forEach(a => {
      if (isEmpty(a.source)) return;
      const node = owner.getAccessValue(a.source!, target);
      if (!node) {
        logger.warn('[Relation][Call][Attach]', owner, target, a.source, 'not found');
        return;
      }
      target.recordSubscription(node.subscribe(handler), relation);
    });
  }

  detach(relation: IRelation, owner: IValueAccess, target: IValueAccess): void {
    target.clearSubscription(relation);
  }

  async process(owner: IValueAccess, target: IValueAccess): Promise<unknown> {
    if (!this._func) return undefined;
    try
    {
      const mode = this._call?.mode ?? ApplyMode.Call;
      // keep the lazy array access for local collection modes so the path is resolved per element
      const keepLazy = mode !== ApplyMode.Call && !this._func.isRemote;
      return await this._func.call(this._call!.args?.map(a => {
        if (isEmpty(a.source)) return a.value;
        const node = owner.getAccessValue(a.source!, target);
        return keepLazy && isArrayAccessNode(node) ? node : node?.getValue();
      }) ?? [], this._call?.mode, owner);
    }
    catch (error)
    {
      logger.error('[CallProcess]', owner, this._call, error);
      return undefined;
    }
  }

  hasDepends(): boolean { return this._call?.args?.some(a => !isEmpty(a.source)) ?? false; }
}