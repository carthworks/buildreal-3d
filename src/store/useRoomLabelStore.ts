"use client";

import { create } from "zustand";

/** Tells the viewport HUD when the closed house hides most of the room labels. */
export const useRoomLabelStore = create<{ mostlyHidden: boolean }>(() => ({ mostlyHidden: false }));
