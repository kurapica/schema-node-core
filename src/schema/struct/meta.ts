// =============================================================================
// StructSchema — extension data stored under the "struct" key in NodeSchema
// StructProperty is the Property<StructSchema> bridge for getProperty/getProperties
// =============================================================================

import { Meta, getMetaFields, getMetaProperties } from '../../attribute/meta';
import { RuntimeNodeType } from '../../property/core/runtimeNodeType';
import { PrimaryIndex, UniqueIndex, Index } from '../../property/core/indexes';
import { SchemaKind } from '../../property/record/schemaKind';
import { NodeKind } from '../../property/record/nodeKind';
import { NodeValueKind } from '../../property/record/nodeValueKind';
import { SchemaType } from '../../property/core/schemaType';
import { Attach } from './property/attach';
import { Append } from '../../property/core/append';
import { OfNodeKind } from '../../property/core/ofNodeKind';
import { SchemaGenerator } from '../../property/core/schemaGenerator';
import { Display } from '../../property/common/display';
import { Default } from '../../property/common/default';
import { EntrySourceProvider } from '../../property/core/entrySourceProvider';
import { AccessValueTypeProvider } from '../../property/core/accessValueTypeProvider';
import { getProperty, setProperty, setPropertyValue } from '../../property/propertyOwner';
import { combinePaths } from '../../utility/toolset';
import { getRelationSchemas, Relation } from '../../attribute/relation';
import { Base } from '../../property/core/base';
import { getMetaPropertiesForSchema, saveNodeSchema } from '../../runtime/schemaRuntime';
import { buildFuncCall } from '../../schema/function/type';
import { Relations } from '../relation/property';
import { StructType } from './runtime';
import { StructNode } from './node';
import { DataNodeType } from '../../property/core/dataNodeType';
import { TypeProvider } from '../../property/core/typeProvider';
import { StructValue } from './property/structValue';
import { Valid } from '../../property/common/valid';
import { Require } from '../../property/common/require';
import { StructProperty } from './struct';
import { Primary } from '../array/property/primary';
import { Indexes, type DataIndex } from '../array/property/indexes';
import { Generics } from '../generic/generics';
import { ArrayProperty } from '../array/array';
import { SchemaUsage } from '../../property/core/schemaUsage';
import { Visible } from '../../property/common/visible';
import { OverrideType } from '../../property/core/overrideType';
import { Disable } from '../../property/common/disable';
import { Description } from '../../property/common/description';
import { InVisible } from '../../property/common/invisible';
import { Immutable } from '../../property/common/immutable';
import { ReadOnly } from '../../property/common/readOnly';
import { KindProvider } from '../../property/core/kindProvider';
import { Init } from '../../property/common/init';
import { Unpack } from './property/unpack';

import type { GenericParameter } from  '../../schema/generic/type';
import type { StructFieldSchema, StructSchema } from './type';
import type { NodeSchema } from '../node/type';
import type { ArraySchema } from '../array/type';
import type { LocaleString } from '../../struct/localeString/type';

import { SCHEMA_KIND_NODE_STRUCT, SCHEMA_KIND_NODE_STRUCT_FIELD, SCHEMA_KIND_NODE, NS_SYSTEM_SCHEMA_STRUCT, SCHEMA_KIND_ORDER_STRUCT, SCHEMA_KIND_ORDER_STRUCT_FIELD, NS_SYSTEM_IDENTIFIER, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE, NODE_KIND_ARRAY, NODE_SELF, NS_SYSTEM_SCHEMA_REFLECT_IS_NODE_KIND, NS_SYSTEM_SCHEMA_REFLECT_STRUCT, NS_SYSTEM_SCHEMA_REFLECT_TYPE, SCHEMA_KIND_NODE_STRUCT_USAGE, SCHEMA_KIND_NODE_STRUCT_DEFINE, TYPE_PROVIDER, NS_SYSTEM_SCHEMA_ARRAY, NS_SYSTEM_OBJECT, NS_SYSTEM_LOGIC, NODE_KIND_INT, NODE_KIND_DECIMAL, NODE_KIND_DATE, NS_SYSTEM_INTRINSIC, NODE_KIND_STRING, NODE_KIND_STRUCT, SCHEMA_KIND_NODE_STRUCT_FIELD_USAGE, NODE_KIND_PROPERTY } from '../../utility/constant';
import { Alias } from '../../property/core/alias';
import { ForSchema } from '../../property/core/forSchema';
import { PropertyValueType } from '../../property/core/propertyValueType';
import { Property } from '../../property/property';


/** The struct schema kind */
@Meta(SchemaKind, [SCHEMA_KIND_NODE_STRUCT, SCHEMA_KIND_ORDER_STRUCT])
@Meta(NodeKind, [NODE_KIND_STRUCT, SCHEMA_KIND_ORDER_STRUCT])
@Meta(NodeValueKind, [NODE_KIND_STRUCT, SCHEMA_KIND_ORDER_STRUCT])
@Meta(RuntimeNodeType, StructType)
@Meta(SchemaGenerator, generateStructSchema)
@Meta(SchemaUsage, `${NS_SYSTEM_SCHEMA_STRUCT}.usage`)
@Meta(Append, [Generics, Relations, Valid, EntrySourceProvider, AccessValueTypeProvider, TypeProvider, KindProvider])
@Meta(StructValue)
@Meta(DataNodeType, StructNode)
class StructKind{}

/** Built-in struct type Meta registration (NOT exported). */
@Meta(SchemaKind, [SCHEMA_KIND_NODE_STRUCT_DEFINE, SCHEMA_KIND_ORDER_STRUCT])
@Meta(Append, [Generics, Relations, Valid])
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.schema`)
@Meta(Attach, SCHEMA_KIND_NODE_STRUCT_DEFINE)
@Meta(EntrySourceProvider, buildFuncCall(`${NS_SYSTEM_SCHEMA_REFLECT_STRUCT}.getaccessentries`, '@fields', NODE_SELF))
@Meta(AccessValueTypeProvider, buildFuncCall(`${NS_SYSTEM_SCHEMA_REFLECT_STRUCT}.getaccessvaluetype`, '@fields', NODE_SELF))
@Meta(KindProvider, SCHEMA_KIND_NODE_STRUCT_FIELD)
class StructSchemaMeta implements StructSchema {
  @Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.fields`)
  fields: StructFieldSchema[] = [];
}

@Meta(SchemaKind, [SCHEMA_KIND_NODE_STRUCT_USAGE, SCHEMA_KIND_ORDER_STRUCT])
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.usage`)
@Meta(Attach, SCHEMA_KIND_NODE_STRUCT_USAGE)
@Meta(EntrySourceProvider, buildFuncCall(`${NS_SYSTEM_SCHEMA_REFLECT_TYPE}.getaccessentries`, TYPE_PROVIDER, NODE_SELF))
@Meta(AccessValueTypeProvider, buildFuncCall(`${NS_SYSTEM_SCHEMA_REFLECT_TYPE}.getaccessvaluetype`, TYPE_PROVIDER, NODE_SELF))
class StructUsage {}

/** The struct field schema meta */
@Meta(SchemaKind, [SCHEMA_KIND_NODE_STRUCT_FIELD_USAGE, SCHEMA_KIND_ORDER_STRUCT_FIELD])
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.field`)
@Meta(TypeProvider, 'type')
@Meta(Attach, SCHEMA_KIND_NODE_STRUCT_FIELD_USAGE)
class StructFieldSchemaMeta implements StructFieldSchema {
  /** The field name */
  @Meta(SchemaType, NS_SYSTEM_IDENTIFIER)
  @Meta(Require, true)
  @Meta(PrimaryIndex)
  @Relation(Default,'call', buildFuncCall(`${NS_SYSTEM_SCHEMA_REFLECT_TYPE}.gettypename`, '@type'))
  name!: string;

  /** The field type */
  @Meta(SchemaType, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
  @Meta(Require, true)
  type!: string;
}

@Meta(SchemaKind, [SCHEMA_KIND_NODE_STRUCT_FIELD, SCHEMA_KIND_ORDER_STRUCT_FIELD])
@Meta(Append, [Disable, Display, Description, Visible, InVisible, Immutable, ReadOnly, Require, OverrideType, Init])
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.fielddefine`)
@Meta(Attach, SCHEMA_KIND_NODE_STRUCT_FIELD)
class StructFieldDefine {}

@Meta(Alias, 'fieldDefine')
@Meta(ForSchema, [SCHEMA_KIND_NODE_STRUCT_FIELD_USAGE])
@Meta(OfNodeKind, NODE_KIND_PROPERTY)
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.fielddefineprop`)
@Meta(PropertyValueType, `${NS_SYSTEM_SCHEMA_STRUCT}.fielddefine`)
@Meta(Unpack, true)
@Relation(Visible, 'call', buildFuncCall(NS_SYSTEM_SCHEMA_REFLECT_IS_NODE_KIND, "@type", false, NODE_KIND_STRING, NODE_KIND_INT, NODE_KIND_DECIMAL, NODE_KIND_DATE), 'fieldDefine.init')
@Relation(Default, 'call', buildFuncCall(`${NS_SYSTEM_INTRINSIC}.assign`, '@type'), 'fieldDefine.init.return')
class FieldDefineProp extends Property<StructFieldDefine> {}

@Meta(Alias, 'arrayDefine')
@Meta(ForSchema, [SCHEMA_KIND_NODE_STRUCT_FIELD_USAGE])
@Meta(OfNodeKind, NODE_KIND_PROPERTY)
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.arraydefineprop`)
@Meta(PropertyValueType, `${NS_SYSTEM_SCHEMA_ARRAY}.usage`)
@Meta(Unpack, true)
@Relation(Visible, 'call', buildFuncCall(NS_SYSTEM_SCHEMA_REFLECT_IS_NODE_KIND, "@type", false, NODE_KIND_ARRAY))
class ArrayDefineProp extends Property<any> {}

@Meta(Alias, 'valueDefine')
@Meta(ForSchema, [SCHEMA_KIND_NODE_STRUCT_FIELD_USAGE])
@Meta(OfNodeKind, NODE_KIND_PROPERTY)
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.valuedefineprop`)
@Meta(PropertyValueType, NS_SYSTEM_OBJECT)
@Meta(Unpack, true)
@Relation(Visible, 'call', buildFuncCall(`${NS_SYSTEM_LOGIC}.notempty`, '@type'))
@Relation(OverrideType, 'call', buildFuncCall(`${NS_SYSTEM_SCHEMA_REFLECT_TYPE}.getusagetype`, '@type', true))
class valueDefineProp extends Property<any> {}

/** Represents the struct value type */
@Meta(OfNodeKind, NODE_KIND_STRING)
@Meta(SchemaType, `${NS_SYSTEM_SCHEMA_STRUCT}.type`)
@Meta(Base, NS_SYSTEM_SCHEMA_NODE_VALUE_TYPE)
@Meta(Valid, buildFuncCall(NS_SYSTEM_SCHEMA_REFLECT_IS_NODE_KIND, NODE_SELF, false, NODE_KIND_STRUCT))
class StructTypeMeta {}

// ── Helper ─────────────────────────────────────────────────────────────────

function generateStructSchema(namespace: string, name: string, ctor: Function) {
  const structName = combinePaths(namespace, name);
  const nodeSchema: NodeSchema = { namespace, name, kind: NODE_KIND_STRUCT };
  const structSchema: StructSchema = { fields: [] };

  // Collect primary fields & indexes from Meta-declared fields
  const primaries: { order: number; field: string }[] = [];
  const pendingIndexes = new Map<string, { name: string; isUnique: boolean; fields: { order: number; field: string }[] }>();

  const fields = getMetaFields(ctor);
  for (const field of fields) {
    // Gets the schema type for the field
    const props = getMetaProperties(ctor, undefined, field);
    const schemaType = props.find(p => p instanceof SchemaType);
    if (!schemaType?.hasValue) {
      console.error(`The field ${field}'s schema type missing in struct ${structName}`);
      continue;
    }

    // Generate the StructFieldSchema with savable properties and add to the struct schema
    const fieldSchema: StructFieldSchema & { display?: LocaleString } = { name: field, type: schemaType.getValue<string>()!, display: { key: `${structName}.${field.toLowerCase()}` } as LocaleString };
    props.filter(p => p.savable).forEach(p => setProperty(fieldSchema, p));
    structSchema.fields.push(fieldSchema);

    // Collect index metadata per field
    for (const prop of props) {
      if (prop instanceof PrimaryIndex) {
        primaries.push({ order: prop.order, field });
      } else if (prop instanceof UniqueIndex) {
        const value = prop.getValue<string>();
        const indexName = value || field;
        if (!pendingIndexes.has(indexName)) {
          pendingIndexes.set(indexName, { name: indexName, isUnique: true, fields: [] });
        } else {
          pendingIndexes.get(indexName)!.isUnique = true;
        }
        pendingIndexes.get(indexName)!.fields.push({ order: prop.order, field });
      } else if (prop instanceof Index) {
        const value = prop.getValue<string>();
        const indexName = value || field;
        if (!pendingIndexes.has(indexName)) {
          pendingIndexes.set(indexName, { name: indexName, isUnique: false, fields: [] });
        }
        pendingIndexes.get(indexName)!.fields.push({ order: prop.order, field });
      }
    }
  }

  // Build
  setPropertyValue(nodeSchema, Display, { key: structName });
  getMetaPropertiesForSchema(SCHEMA_KIND_NODE, ctor).forEach(p => setProperty(nodeSchema, p));
  getMetaPropertiesForSchema(SCHEMA_KIND_NODE_STRUCT, ctor).forEach(p => setProperty(structSchema, p));

  // Collect relations
  const relations = getRelationSchemas(ctor);
  if (relations.length > 0)
    setPropertyValue(structSchema, Relations, relations);
  
  // save struct schema
  setPropertyValue(nodeSchema, StructProperty, structSchema);
  saveNodeSchema(nodeSchema);

  // Companion ArraySchema
  const primaryFields = buildOrderedFields(primaries);
  const dataIndexes = buildDataIndexes(pendingIndexes);
  if (primaryFields.length > 0 || dataIndexes.length > 0) {
    const arraySchema: ArraySchema = { element: structName };
    if (primaryFields.length > 0) {
      setPropertyValue(arraySchema, Primary, primaryFields);
    }
    if (dataIndexes.length > 0) {
      setPropertyValue(arraySchema, Indexes, dataIndexes);
    }
    // generic
    const generics = getProperty(structSchema, Generics);
    if (generics?.hasValue)
    {
      setProperty(arraySchema, generics);
      arraySchema.element = `${structName}<${generics.getValue<GenericParameter[]>()!.map(g => g.name).join(',')}>`
    }

    const arrayNode: NodeSchema = { namespace, name: `${name}s`, kind: NODE_KIND_ARRAY };
    setPropertyValue(arrayNode, Display, { key: `{LIST.PREFIX}{${structName}}{LIST.SUFFIX}` });
    setPropertyValue(arrayNode, ArrayProperty, arraySchema);
    saveNodeSchema(arrayNode);
  }
}

function buildOrderedFields(items: { order: number; field: string }[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of [...items].sort((a, b) => a.order - b.order)) {
    if (item.field && !seen.has(item.field)) {
      seen.add(item.field);
      result.push(item.field);
    }
  }
  return result;
}

function buildDataIndexes(indexes: Map<string, { name: string; isUnique: boolean; fields: { order: number; field: string }[] }>): DataIndex[] {
  const result: DataIndex[] = [];
  for (const [, idx] of indexes) {
    const fields = buildOrderedFields(idx.fields);
    if (fields.length > 0) {
      result.push({ name: idx.name, fields, isUnique: idx.isUnique });
    }
  }
  return result;
}