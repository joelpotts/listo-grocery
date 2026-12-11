/** What `DragList` hands to `DragHandle` (spread with `v-bind="handle"`). */
export interface HandleBindings {
  /** Name used in the handle label, e.g. "Rice". */
  itemName: string;
  /** True while a keyboard lift is active on this item. */
  lifted: boolean;
  /** `DragList`'s `disabled`: the handle renders nothing. */
  disabled: boolean;
  /** Id of `DragList`'s visually hidden hint. */
  hintId: string;
  onKeydown: (event: KeyboardEvent) => void;
  onBlur: (event: FocusEvent) => void;
}
