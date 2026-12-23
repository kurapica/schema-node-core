import type { IValueAccess } from '../../interface';

/** The array schema */
export interface ArraySchema {
  element: string;
}

/** The array-like source iterated lazily by an array access node. */
export interface ILazyArraySource extends Iterable<IValueAccess> {
  /** The element count */
  readonly length: number;
  /** Get the element by index */
  at(index: number): IValueAccess | undefined;
}

/**
 * The lazy array access node contract.
 * Mirrors C# SchemaNode.Core/Node/ArrayNode.cs ArrayAccessNode.
 */
export interface IArrayAccessNode extends IValueAccess, Iterable<IValueAccess> {
  /** The original array node */
  readonly arrayNode: ILazyArraySource;
  /** The access path relative to every element */
  readonly arrayAccess: string;
}

/**
 * Whether the value is a lazy array access node.
 * Structural check so the function runtime does not need to import the node
 * class, which would introduce a circular dependency.
 */
export function isArrayAccessNode(value: unknown): value is IArrayAccessNode {
  const node = value as Partial<IArrayAccessNode> | null | undefined;
  return !!node && typeof node.arrayAccess === 'string' && !!node.arrayNode;
}
