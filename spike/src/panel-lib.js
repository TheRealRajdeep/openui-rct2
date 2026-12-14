import { createLibrary, defineComponent, action, markReactive } from "@openuidev/lang-core"; import { z } from "zod/v4";
const c = (name, description, shape) => defineComponent({ name, description, props: z.object(shape), component: null });
const bound = z.number(); markReactive(bound); const tone = z.enum(["normal", "good", "warn", "bad"]).optional();
const Text = c("Text", "A short paragraph, at most 140 characters", { text: z.string(), tone });
const Stat = c("Stat", "One labelled value", { label: z.string(), value: z.union([z.string(), z.number()]), tone });
const Meter = c("Meter", "A horizontal bar showing value out of max", { label: z.string(), value: z.number(), max: z.number(), tone });
const Stepper = c("Stepper", "Number control with - and + buttons, bound to a $variable", { label: z.string(), value: bound, min: z.number(), max: z.number(), step: z.number().optional() });
const Button = c("Button", "Runs an action when clicked", { label: z.string(), action: action() });
const Panel = c("Panel", "The window. Root of every answer", { title: z.string(), children: z.array(z.union([Text.ref, Stat.ref, Meter.ref, Stepper.ref, Button.ref])) });
export const panelLibrary = createLibrary({ root: "Panel", components: [Panel, Text, Stat, Meter, Stepper, Button] });
export const panelTools = [
  { name: "get_park", description: "Live park numbers", inputSchema: { type: "object", properties: {} }, outputSchema: { type: "object", properties: { cash: { type: "number" }, guests: { type: "number" }, rating: { type: "number", description: "0-999" } } } },
  { name: "get_ride", description: "Live numbers for one ride", inputSchema: { type: "object", properties: { ride: { type: "number" } } }, outputSchema: { type: "object", properties: { name: { type: "string" }, price: { type: "number" }, excitement: { type: "number" }, intensity: { type: "number" }, nausea: { type: "number" }, status: { type: "string" }, customers: { type: "number" } } } },
  { name: "set_ride_price", description: "Changes a ride's ticket price, 0 to 20", inputSchema: { type: "object", properties: { ride: { type: "number" }, price: { type: "number" } } }, outputSchema: { type: "object", properties: { ok: { type: "boolean" } } } } ];
