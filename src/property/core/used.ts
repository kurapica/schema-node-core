// =============================================================================
// Mirrors C# SchemaNode.Core/Property/Core/Used.cs
// =============================================================================

import { Meta } from '../../attribute/meta';
import { Alias } from './alias';
import { Property } from '../property';

import type { IProperty, IPropertyProvider, PropertyCtor } from '../../interface';

/**
 * The type is used, so features can check if not changable.
 * This is a runtime property, so won't be tracked by the property.
 */
@Meta(Alias, 'used')
export class Used extends Property<boolean> {}

/** The shared used property, the runtime flag is the same for every used node. */
const usedProperty = new Used();
usedProperty.setValue(true);

/**
 * The used property provider for checking.
 * Mirrors C# SchemaNode.Core/Property/Core/Used.cs UsedProvider.
 */
export class UsedProvider implements IPropertyProvider {
  /** The shared single used provider */
  static readonly Single = new UsedProvider();

  getProperty<T extends IProperty>(propCtor: PropertyCtor | string): T | undefined {
    return matches(propCtor) ? usedProperty as unknown as T : undefined;
  }

  getPropertyValue<T>(propCtor: PropertyCtor | string): T | undefined {
    return this.getProperty<IProperty>(propCtor)?.getValue() as T | undefined;
  }

  *getProperties<T extends IProperty>(propCtor: PropertyCtor | string): Generator<T> {
    if (matches(propCtor)) yield usedProperty as unknown as T;
  }

  *getPropertyValues<T>(propCtor: PropertyCtor | string): Generator<T> {
    for (const prop of this.getProperties(propCtor)) yield prop.getValue() as T;
  }

  *filterProperties(predicate: (prop: IProperty) => boolean): Generator<IProperty> {
    if (predicate(usedProperty)) yield usedProperty;
  }
}

/** Whether the property selector asks for the used property */
function matches(propCtor: PropertyCtor | string): boolean {
  return typeof propCtor === 'string'
    ? propCtor.toLowerCase() === 'used'
    : propCtor === Used;
}
