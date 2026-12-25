// =============================================================================
// Mirrors C# SchemaNode.Core/Property/Struct/VariadicEnable.cs
// =============================================================================

import { Meta } from '../../../attribute/meta';
import { Alias } from '../../../property/core/alias';
import { ForSchema } from '../../../property/core/forSchema';
import { OfNodeKind } from '../../../property/core/ofNodeKind';
import { SchemaType } from '../../../property/core/schemaType';
import { PropertyValueType } from '../../../property/core/propertyValueType';
import { Static } from '../../../property/core/static';
import { ReadOnly } from '../../../property/common/readOnly';
import { InVisible } from '../../../property/common/invisible';
import { Property } from '../../../property/property';

import { NODE_KIND_PROPERTY, NS_SYSTEM_BOOL, NS_SYSTEM_SCHEMA_PRO_STRUCT, SCHEMA_KIND_NODE_STRUCT_FIELD } from '../../../utility/constant';

/**
 * Declare the argument array of the field supports the variadic argument,
 * the last element is the variadic one and it is hidden when not enabled.
 */
@Meta(Alias, 'variadicEnable')
@Meta(ForSchema, [SCHEMA_KIND_NODE_STRUCT_FIELD])
@Meta(OfNodeKind, NODE_KIND_PROPERTY)
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_PRO_STRUCT}.variadicEnable`)
@Meta(PropertyValueType, NS_SYSTEM_BOOL)
@Meta(Static, true)
@Meta(InVisible, true)
@Meta(ReadOnly, true)
export class VariadicEnable extends Property<boolean> {}
