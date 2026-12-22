export const PieceCategory = {
  ARTIFICIAL_INTELLIGENCE: 'ARTIFICIAL_INTELLIGENCE',
  DEVELOPER_TOOLS: 'DEVELOPER_TOOLS',
  PRODUCTIVITY: 'PRODUCTIVITY',
} as const;

export type PieceCategoryValue = (typeof PieceCategory)[keyof typeof PieceCategory];

export type AuthValidationResult =
  | { valid: true }
  | { valid: false; error: string };

export interface SecretTextAuthProperty {
  readonly type: 'SECRET_TEXT';
  readonly displayName: string;
  readonly description?: string;
  readonly required: boolean;
  readonly validate?: (params: { auth: string }) => Promise<AuthValidationResult>;
}

export type PropertyType =
  | 'SHORT_TEXT'
  | 'LONG_TEXT'
  | 'NUMBER'
  | 'CHECKBOX'
  | 'STATIC_DROPDOWN'
  | 'ARRAY'
  | 'JSON'
  | 'OBJECT';

export interface DropdownOption<T = string> {
  readonly label: string;
  readonly value: T;
}

export interface PropertyDefinition<T = unknown> {
  readonly type: PropertyType;
  readonly displayName: string;
  readonly description?: string;
  readonly required: boolean;
  readonly defaultValue?: T;
  readonly options?: {
    readonly disabled?: boolean;
    readonly placeholder?: string;
    readonly options: readonly DropdownOption<T>[];
  };
}

export type ActionProps = Record<string, PropertyDefinition<unknown>>;

type InferPropValue<P> = P extends PropertyDefinition<infer T>
  ? P extends { readonly required: true }
    ? T
    : T | undefined
  : unknown;

export type PropsValue<TProps extends ActionProps> = {
  [K in keyof TProps]: InferPropValue<TProps[K]>;
};

export interface ActionContext<TAuth, TProps extends ActionProps> {
  readonly auth: TAuth;
  readonly propsValue: PropsValue<TProps>;
}

export interface ActionDefinition<TAuth = string, TProps extends ActionProps = ActionProps> {
  readonly name: string;
  readonly displayName: string;
  readonly description: string;
  readonly auth?: SecretTextAuthProperty;
  readonly props: TProps;
  run(context: ActionContext<TAuth, TProps>): Promise<unknown>;
}

export interface RegisteredAction<TAuth = string> {
  readonly name: string;
  readonly displayName: string;
  readonly description: string;
  readonly auth?: SecretTextAuthProperty;
  readonly props: ActionProps;
  run(context: ActionContext<TAuth, never>): Promise<unknown>;
}

export interface PieceDefinition<TAuth = string> {
  readonly name: string;
  readonly displayName: string;
  readonly description: string;
  readonly auth: SecretTextAuthProperty;
  readonly minimumSupportedRelease: string;
  readonly logoUrl: string;
  readonly categories: readonly PieceCategoryValue[];
  readonly authors: readonly string[];
  readonly actions: readonly RegisteredAction<TAuth>[];
  readonly triggers: readonly unknown[];
}

export const PieceAuth = {
  SecretText(config: Omit<SecretTextAuthProperty, 'type'>): SecretTextAuthProperty {
    return {
      type: 'SECRET_TEXT',
      ...config,
    };
  },
};

export const Property = {
  ShortText<R extends boolean>(config: {
    displayName: string;
    description?: string;
    required: R;
    defaultValue?: string;
  }): PropertyDefinition<string> & { readonly required: R } {
    return { type: 'SHORT_TEXT', ...config };
  },
  LongText<R extends boolean>(config: {
    displayName: string;
    description?: string;
    required: R;
    defaultValue?: string;
  }): PropertyDefinition<string> & { readonly required: R } {
    return { type: 'LONG_TEXT', ...config };
  },
  Number<R extends boolean>(config: {
    displayName: string;
    description?: string;
    required: R;
    defaultValue?: number;
  }): PropertyDefinition<number> & { readonly required: R } {
    return { type: 'NUMBER', ...config };
  },
  Checkbox<R extends boolean>(config: {
    displayName: string;
    description?: string;
    required: R;
    defaultValue?: boolean;
  }): PropertyDefinition<boolean> & { readonly required: R } {
    return { type: 'CHECKBOX', ...config };
  },
  StaticDropdown<T extends string, R extends boolean>(config: {
    displayName: string;
    description?: string;
    required: R;
    defaultValue?: T;
    options: {
      disabled?: boolean;
      placeholder?: string;
      options: readonly DropdownOption<T>[];
    };
  }): PropertyDefinition<T> & { readonly required: R } {
    return { type: 'STATIC_DROPDOWN', ...config };
  },
  Array<R extends boolean>(config: {
    displayName: string;
    description?: string;
    required: R;
    defaultValue?: unknown[];
  }): PropertyDefinition<unknown[]> & { readonly required: R } {
    return { type: 'ARRAY', ...config };
  },
  Json<R extends boolean>(config: {
    displayName: string;
    description?: string;
    required: R;
    defaultValue?: unknown;
  }): PropertyDefinition<unknown> & { readonly required: R } {
    return { type: 'JSON', ...config };
  },
  Object<R extends boolean>(config: {
    displayName: string;
    description?: string;
    required: R;
    defaultValue?: Record<string, unknown>;
  }): PropertyDefinition<Record<string, unknown>> & { readonly required: R } {
    return { type: 'OBJECT', ...config };
  },
};

export function createAction<TProps extends ActionProps, TAuth = string>(
  config: ActionDefinition<TAuth, TProps>,
): ActionDefinition<TAuth, TProps> {
  return config;
}

export function createPiece<TAuth = string>(
  config: PieceDefinition<TAuth>,
): PieceDefinition<TAuth> {
  return config;
}
