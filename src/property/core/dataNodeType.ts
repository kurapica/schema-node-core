import { Meta } from '../../attribute/meta';
import { getMetaProperties } from '../../attribute/meta';
import { Alias } from './alias';
import { Property } from '../property';

import type { ValueAccessFactory } from '../../interface';

/** Declare the data node type */
@Meta(Alias, 'dataNodeType')
export class DataNodeType extends Property<ValueAccessFactory> {}

/** Declare the array data node type */
@Meta(Alias, 'arrayDataNodeType')
export class ArrayDataNodeType extends Property<ValueAccessFactory> {}

// =============================================================================
// Mirrors C# SchemaNode.Core/Property/Core/DataNodeType.cs DataNodeTypeResolver
// =============================================================================

/**
 * Whether the given node type describes an array node, which owns its elements.
 * The array node templates are marked with the static flag, so the shape can be
 * told apart without importing the node class here.
 */
export function isArrayNodeType(nodeType: ValueAccessFactory | undefined): boolean {
  return !!nodeType && (nodeType as unknown as { isArrayNodeType?: boolean }).isArrayNodeType === true;
}

/**
 * Gets the declared data node type of the schema type matching the requested shape,
 * the array node type is never used as an element node type and vice versa.
 */
export function getDeclaredDataNodeType(schemaType: Function | undefined, array: boolean): ValueAccessFactory | undefined {
  if (!schemaType) return undefined;

  for (const meta of getMetaProperties(schemaType, DataNodeType)) {
    if (!meta.hasValue) continue;
    const nodeType = meta.getValue<ValueAccessFactory>();
    if (nodeType && isArrayNodeType(nodeType) === array) return nodeType;
  }

  return undefined;
}