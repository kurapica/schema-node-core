import { InVisible } from "../../../property/common/invisible";
import { ReadOnly } from "../../../property/common/readOnly";
import { Used } from "../../../property/core/used";
import { ArrayNodeTemplate } from "../../array/node";
import { MaxSize } from "../../array/property/maxSize";
import { MinSize } from "../../array/property/minSize";
import { VariadicEnable } from "../../struct/property/variadicEnable";

import type { ArrayType } from "../../array/runtime";
import type { StructNode } from "../../struct/node";
import type { IPropertyProvider, IValueAccess } from "../../../interface";

/** The function arguments node */
export class FuncArgsNode extends ArrayNodeTemplate<StructNode>
{
  private _showVariadic = true;

  constructor(type: ArrayType, value: unknown, parent?: IValueAccess, ...propProviders: IPropertyProvider[]) {
    super(type, value, parent, ...propProviders);

    // the arguments are immutable if the function is used, the flag comes from the ancestor node
    if (this.getAncestorPropertyValue<boolean>(Used) === true)
      this.setPropertyValue(ReadOnly, true, this);

    // variadic arguments are the last
    this._showVariadic = this.getPropertyValue<boolean>(VariadicEnable) === true;

    // Un-modifiable
    if (this.getAncestorPropertyValue<boolean>(Used) === true)
    {
      this.setPropertyValue(MinSize, this.length, this);
      this.setPropertyValue(MaxSize, this.length, this);
      for (const arg of this)
      {
        arg.getAccessValue("name")?.setPropertyValue(ReadOnly, true, this);
        arg.getAccessValue("type")?.setPropertyValue(ReadOnly, true, this);
        const argDefine = arg.getAccessValue("argDefine");
        if (argDefine)
        {
          argDefine.getAccessValue("require")?.setPropertyValue(ReadOnly, true, this);
          argDefine.getAccessValue("variadic")?.setPropertyValue(ReadOnly, true, this);
        }
      }

      this.refreshVariadic();
    }
    else
      this.recordSubscription(this.subscribeItem(() => this.refreshVariadic(), true), this);
  }

  /** Refresh the variadic argument visibility */
  private refreshVariadic()
  {
    for (let i = 0; i < (!this._showVariadic ? this.length : this.length - 1); i++)
    {
      const variadic = this.at(i)?.getAccessValue("argDefine.variadic");
      if (!variadic) continue;
      variadic.setValue(undefined);
      variadic.setPropertyValue(InVisible, true, this);
    }

    if (this._showVariadic && this.length > 0)
      this.at(this.length - 1)?.getAccessValue("argDefine.variadic")?.setPropertyValue(InVisible, false, this);
  }
}
