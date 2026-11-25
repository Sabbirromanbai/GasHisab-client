"use client"

import * as React from "react"
import * as Menu from "@base-ui/react/menu"
import { Separator as MenuSeparator } from "@base-ui/react/separator"
import { cn } from "@workspace/ui/lib/utils"
import { Check, ChevronRight, Circle } from "lucide-react"

// Access components via the Menu namespace (exported as `Menu` from index.mjs)
// The actual component exports are in the Menu namespace
const MenuComponents = Menu.Menu

const DropdownMenu = MenuComponents.Root
const DropdownMenuTrigger = MenuComponents.Trigger
const DropdownMenuGroup = MenuComponents.Group
const DropdownMenuPortal = MenuComponents.Portal
const DropdownMenuPositioner = MenuComponents.Positioner
const DropdownMenuPopup = MenuComponents.Popup
const DropdownMenuSub = MenuComponents.SubmenuRoot
const DropdownMenuSubTrigger = MenuComponents.SubmenuTrigger
const DropdownMenuRadioGroup = MenuComponents.RadioGroup
const DropdownMenuItem = MenuComponents.Item
const DropdownMenuCheckboxItem = MenuComponents.CheckboxItem
const DropdownMenuCheckboxItemIndicator = MenuComponents.CheckboxItemIndicator
const DropdownMenuRadioItem = MenuComponents.RadioItem
const DropdownMenuRadioItemIndicator = MenuComponents.RadioItemIndicator
const DropdownMenuLabel = MenuComponents.GroupLabel
const DropdownMenuSeparator = MenuSeparator

const DropdownMenuSubContent = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPopup>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPopup>
>(({ className, ...props }, ref) => (
  <DropdownMenuPortal>
    <DropdownMenuPositioner>
      <DropdownMenuPopup
        ref={ref}
        className={cn(
          "z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md",
          className
        )}
        {...props}
      />
    </DropdownMenuPositioner>
  </DropdownMenuPortal>
))
DropdownMenuSubContent.displayName = "DropdownMenuSubContent"

const DropdownMenuContent = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPopup>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPopup>
>(({ className, ...props }, ref) => (
  <DropdownMenuPortal>
    <DropdownMenuPositioner>
      <DropdownMenuPopup
        ref={ref}
        className={cn(
          "z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md",
          className
        )}
        {...props}
      />
    </DropdownMenuPositioner>
  </DropdownMenuPortal>
))
DropdownMenuContent.displayName = "DropdownMenuContent"

// Wrapper components to add custom className handling and inset support
const DropdownMenuItemWrapper = React.forwardRef<
  React.ElementRef<typeof DropdownMenuItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuItem> & { inset?: boolean }
>(({ className, inset, ...props }, ref) => (
  <DropdownMenuItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      inset && "pl-8",
      className
    )}
    {...props}
  />
))
DropdownMenuItemWrapper.displayName = "DropdownMenuItem"

const DropdownMenuCheckboxItemWrapper = React.forwardRef<
  React.ElementRef<typeof DropdownMenuCheckboxItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuCheckboxItem>
>(({ className, children, checked, ...props }, ref) => (
  <DropdownMenuCheckboxItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className
    )}
    checked={checked}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <DropdownMenuCheckboxItemIndicator>
        <Check className="h-4 w-4" />
      </DropdownMenuCheckboxItemIndicator>
    </span>
    {children}
  </DropdownMenuCheckboxItem>
))
DropdownMenuCheckboxItemWrapper.displayName = "DropdownMenuCheckboxItem"

const DropdownMenuRadioItemWrapper = React.forwardRef<
  React.ElementRef<typeof DropdownMenuRadioItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuRadioItem>
>(({ className, children, ...props }, ref) => (
  <DropdownMenuRadioItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className
    )}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <DropdownMenuRadioItemIndicator>
        <Circle className="h-2.5 w-2.5 fill-current" />
      </DropdownMenuRadioItemIndicator>
    </span>
    {children}
  </DropdownMenuRadioItem>
))
DropdownMenuRadioItemWrapper.displayName = "DropdownMenuRadioItem"

const DropdownMenuLabelWrapper = React.forwardRef<
  React.ElementRef<typeof DropdownMenuLabel>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuLabel> & { inset?: boolean }
>(({ className, inset, ...props }, ref) => (
  <DropdownMenuLabel
    ref={ref}
    className={cn("px-2 py-1.5 text-sm font-semibold", inset && "pl-8", className)}
    {...props}
  />
))
DropdownMenuLabelWrapper.displayName = "DropdownMenuLabel"

const DropdownMenuShortcut = ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn("ml-auto text-xs tracking-widest opacity-60", className)} {...props} />
)
DropdownMenuShortcut.displayName = "DropdownMenuShortcut"

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItemWrapper as DropdownMenuItem,
  DropdownMenuCheckboxItemWrapper as DropdownMenuCheckboxItem,
  DropdownMenuRadioItemWrapper as DropdownMenuRadioItem,
  DropdownMenuLabelWrapper as DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuRadioGroup,
}