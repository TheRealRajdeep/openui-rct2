// The one component library the model writes against: park windows and coasters.
import { createLibrary, defineComponent, action, markReactive } from "@openuidev/lang-core";
import { z } from "zod/v4";
const c = (name, description, shape) => defineComponent({ name, description, props: z.object(shape), component: null });
const bound = z.number(); markReactive(bound);
const tone = z.enum(["normal", "good", "warn", "bad"]).optional(), side = z.enum(["left", "right"]), colour = z.enum(["black", "grey", "white", "purple", "blue", "light blue", "teal", "green", "dark green", "yellow", "gold", "orange", "brown", "red", "dark red", "pink"]).optional();
const Text = c("Text", "A short paragraph, at most 140 characters", { text: z.string(), tone });
const Stat = c("Stat", "One labelled value", { label: z.string(), value: z.union([z.string(), z.number()]), tone });
const Meter = c("Meter", "A horizontal bar showing value out of max", { label: z.string(), value: z.number(), max: z.number(), tone });
const BarList = c("BarList", "Ranked bars, one per label. Give it two columns plucked from query rows", { labels: z.array(z.string()), values: z.array(z.number()), tone });
const Stepper = c("Stepper", "Number control with - and + buttons, bound to a $variable", { label: z.string(), value: bound, min: z.number(), max: z.number(), step: z.number().optional() });
const Button = c("Button", "Runs an action when clicked", { label: z.string(), action: action() });
const Panel = c("Panel", "A native game window. Use it to answer any question about the park", { title: z.string(), children: z.array(z.union([Text.ref, Stat.ref, Meter.ref, BarList.ref, Stepper.ref, Button.ref])) });
const Station = c("Station", "Station platform, 5-7 tiles", { length: z.number() });
const Lift = c("Lift", "Chain lift hill that pulls the train up, height in metres", { height: z.number() });
const Drop = c("Drop", "Drop, height in metres", { height: z.number(), style: z.enum(["gentle", "steep"]).optional() });
const Hill = c("Hill", "Airtime hill without a chain: up and straight down again, height in metres", { height: z.number() });
const Helix = c("Helix", "Banked downward spiral. turns: 1 to 3 full circles", { side, turns: z.number().optional() });
const Loop = c("Loop", "Vertical loop, 13 metres tall", { side: side.optional() });
const Turn = c("Turn", "Quarter turn", { side });
const ReturnToStation = c("ReturnToStation", "Closes the circuit", {});
const Coaster = c("Coaster", "A roller coaster that gets built in the park, block by block. note is what the player reads: what you built and what you could not do", { name: z.string(), track: z.array(z.union([Station.ref, Lift.ref, Drop.ref, Hill.ref, Loop.ref, Helix.ref, Turn.ref, ReturnToStation.ref])), note: z.string().optional(), trackColour: colour, trainColour: colour });
export const library = createLibrary({ root: "Panel", components: [Panel, Text, Stat, Meter, BarList, Stepper, Button, Coaster, Station, Lift, Drop, Hill, Loop, Helix, Turn, ReturnToStation],
  componentGroups: [{ name: "Park windows", components: ["Panel", "Text", "Stat", "Meter", "BarList", "Stepper", "Button"] }, { name: "Coasters", components: ["Coaster", "Station", "Lift", "Drop", "Hill", "Loop", "Helix", "Turn", "ReturnToStation"] }] });
const num = { type: "number" }, str = { type: "string" }, obj = (properties) => ({ type: "object", properties });
export const tools = [
  { name: "get_park", description: "Live park numbers", inputSchema: obj({}), outputSchema: obj({ cash: num, guests: num, rating: { ...num, description: "0-999" }, litter: { ...num, description: "pieces on the paths" }, handymen: num, mechanics: num, toilets: num, coasters: num, loan: num, canBorrow: { ...num, description: "how much more the bank would lend" } }) },
  { name: "get_complaints", description: "What guests are unhappy about right now, worst first", inputSchema: obj({}), outputSchema: obj({ rows: { type: "array", items: obj({ label: str, guests: num }) } }) },
  { name: "get_rides", description: "Every ride and stall", inputSchema: obj({}), outputSchema: obj({ rows: { type: "array", items: obj({ ride: num, name: str, price: num, customers: num, excitement: num }) } }) },
  { name: "get_ride", description: "Live numbers for one ride or stall. satisfaction and popularity are 0-100, and 0 means nobody has rated it yet. profit and customers are totals since it was built, not per month", inputSchema: obj({ ride: num }), outputSchema: obj({ name: str, status: str, monthsOpen: num, price: num, customers: num, popularity: num, satisfaction: num, profit: num, excitement: num, intensity: num, nausea: num }) },
  { name: "get_guest", description: "Live numbers for one guest, all 0-100 except cash. hunger, thirst and toilet are how badly they need it", inputSchema: obj({ guest: num }), outputSchema: obj({ name: str, happiness: num, energy: num, hunger: num, thirst: num, toilet: num, nausea: num, cash: num, thinking: str }) },
  { name: "open_ride", description: "Opens or closes a ride or stall", inputSchema: obj({ ride: num, open: { type: "boolean" } }), outputSchema: obj({ ok: { type: "boolean" } }) },
  { name: "hire_staff", description: "Hires staff on a monthly wage: handyman £50, mechanic £80. Handymen sweep litter and empty bins, mechanics fix rides", inputSchema: obj({ kind: { type: "string", enum: ["handyman", "mechanic"] }, count: num }), outputSchema: obj({ hired: num }) },
  { name: "place_toilets", description: "Builds toilets beside the busiest paths. Costs the park about £225 each, free for guests to use", inputSchema: obj({ count: num }), outputSchema: obj({ built: num }) },
  { name: "borrow_money", description: "Takes a bigger bank loan, in pounds. Costs interest every month", inputSchema: obj({ amount: num }), outputSchema: obj({ ok: { type: "boolean" } }) },
  { name: "set_price", description: "Changes the price of a ride or stall, in pounds", inputSchema: obj({ ride: num, price: num }), outputSchema: obj({ ok: { type: "boolean" } }) } ];
