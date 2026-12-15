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
const Order = c("Order", "One thing the game does right now. tool: the name of a tool that changes something. args: its arguments", { label: z.string(), tool: z.string(), args: z.record(z.string(), z.any()).optional() });
const Orders = c("Orders", "Carries out the player's instruction at once, in this order. note: one sentence about what to expect next, never about what was done", { title: z.string(), orders: z.array(Order.ref), note: z.string().optional() });
const Station = c("Station", "Station platform, 5-7 tiles", { length: z.number() });
const Lift = c("Lift", "Chain lift hill that pulls the train up, height in metres", { height: z.number() });
const Drop = c("Drop", "Drop, height in metres", { height: z.number(), style: z.enum(["gentle", "steep"]).optional() });
const Hill = c("Hill", "Airtime hill without a chain: up and straight down again, height in metres", { height: z.number() });
const Helix = c("Helix", "Banked downward spiral. turns: 1 to 3 full circles", { side, turns: z.number().optional() });
const Loop = c("Loop", "Vertical loop, 13 metres tall", { side: side.optional() });
const Turn = c("Turn", "Quarter turn", { side });
const ReturnToStation = c("ReturnToStation", "Closes the circuit", {});
const Coaster = c("Coaster", "A roller coaster that gets built in the park, block by block. note is what the player reads: what you built and what you could not do", { name: z.string(), track: z.array(z.union([Station.ref, Lift.ref, Drop.ref, Hill.ref, Loop.ref, Helix.ref, Turn.ref, ReturnToStation.ref])), note: z.string().optional(), trackColour: colour, trainColour: colour });
export const library = createLibrary({ root: "Panel", components: [Panel, Orders, Order, Text, Stat, Meter, BarList, Stepper, Button, Coaster, Station, Lift, Drop, Hill, Loop, Helix, Turn, ReturnToStation],
  componentGroups: [{ name: "Park windows", components: ["Panel", "Text", "Stat", "Meter", "BarList", "Stepper", "Button"] }, { name: "Instructions", components: ["Orders", "Order"] }, { name: "Coasters", components: ["Coaster", "Station", "Lift", "Drop", "Hill", "Loop", "Helix", "Turn", "ReturnToStation"] }] });
const any = {}, bool = { type: "boolean" }, rows = (p) => ({ type: "array", items: obj(p) }), num = { type: "number" }, str = { type: "string" }, obj = (properties) => ({ type: "object", properties });
export const tools = [
  { name: "get_park", description: "Live park numbers", inputSchema: obj({}), outputSchema: obj({ cash: num, guests: num, rating: { ...num, description: "0-999" }, litter: { ...num, description: "pieces on the paths" }, handymen: num, mechanics: num, toilets: num, coasters: num, loan: num, canBorrow: { ...num, description: "how much more the bank would lend" } }) },
  { name: "get_complaints", description: "What guests are unhappy about right now, worst first", inputSchema: obj({}), outputSchema: obj({ rows: { type: "array", items: obj({ label: str, guests: num }) } }) },
  { name: "get_rides", description: "Every ride and stall", inputSchema: obj({}), outputSchema: obj({ rows: { type: "array", items: obj({ ride: num, name: str, kind: str, open: { type: "boolean" }, price: num, customers: num, profitPerHour: { ...num, description: "what it earns right now after running costs, negative means it loses money" }, excitement: num, trains: num, carsPerTrain: num }) } }) },
  { name: "get_ride", description: "Live numbers for one ride or stall. satisfaction and popularity are 0-100, and 0 means nobody has rated it yet. incomePerHour and profitPerHour are what it earns right now, before and after running costs. profit and customers are totals since it was built", inputSchema: obj({ ride: num }), outputSchema: obj({ name: str, status: str, monthsOpen: num, price: num, customers: num, popularity: num, satisfaction: num, incomePerHour: num, profitPerHour: num, profit: num, excitement: num, intensity: num, nausea: num, trains: num, carsPerTrain: num, inLine: num }) },
  { name: "get_guest", description: "Live numbers for one guest, all 0-100 except cash. hunger, thirst and toilet are how badly they need it", inputSchema: obj({ guest: num }), outputSchema: obj({ name: str, happiness: num, energy: num, hunger: num, thirst: num, toilet: num, nausea: num, cash: num, thinking: str }) },
  { name: "get_finances", description: "Cash, loan, and what the park earned and spent last month and so far this month, per category, biggest first. Use this for any question about money", inputSchema: obj({}), outputSchema: obj({ cash: num, loan: num, canBorrow: num, earnedLastMonth: rows({ label: str, pounds: num }), spentLastMonth: rows({ label: str, pounds: num }), earnedThisMonth: rows({ label: str, pounds: num }), spentThisMonth: rows({ label: str, pounds: num }), research: str, entry: str }) },
  { name: "get_crowding", description: "Where the paths are full: the places with the most guests on the paths around them, and whether a new path would help. Use it for questions about crowding", inputSchema: obj({}), outputSchema: obj({ rows: rows({ label: str, guests: num }), guestsOnPaths: num, pathTiles: num, shortcutWouldHelp: bool }) },
  { name: "get_staff", description: "Staff and their wages", inputSchema: obj({}), outputSchema: obj({ rows: rows({ kind: str, count: num, wagesPerMonth: num }) }) },
  // ---- these change the park. `ride` is a number from get_rides or a name. `near` is a ride's name, "<ride> exit", "<ride> entrance", "park entrance" or "busiest"
  ...[
    ["build_stall", "Builds stalls beside a path. kind: drink, food, souvenir, information, toilets, cash machine, first aid, or the exact name of a stall. About £200 to £300 each", { kind: str, near: str, count: num, price: num, name: str }, ["kind"]],
    ["build_ride", "Builds a small ride that stands on its own, with queue and paths, and opens it. ride: a name from canBuild.rides. About £600 to £1500. name: only if the player wants it called something. For coasters use design_coaster", { ride: str, near: str, price: num, name: str }, ["ride"]],
    ["design_coaster", "Starts designing a new coaster after the other orders. request: the player's own words about it", { request: str }, ["request"]],
    ["undo", "Takes back everything the last orders did. Use it when the player says undo", {}, []],
    ["demolish", "Removes a ride or stall for good. The game asks the player to confirm", { ride: any }, ["ride"]],
    ["open_ride", "Opens or closes a ride or stall", { ride: any, open: bool }, ["ride", "open"]],
    ["set_price", "Changes the price of a ride or stall, in pounds", { ride: any, price: num }, ["ride", "price"]],
    ["rename", "Renames a ride or stall. Leave ride out to rename the park", { ride: any, name: str }, ["name"]],
    ["paint_ride", "Changes the colours of a ride", { ride: any, track: str, train: str, supports: str }, ["ride"]],
    ["set_train", "Changes the number of trains, or of cars in each train", { ride: any, cars: num, trains: num }, ["ride"]],
    ["hire_staff", "Hires staff on a monthly wage: handyman £50 (sweeps, empties bins), mechanic £80 (repairs), security £60 (stops vandals), entertainer £55 (cheers up guests and queues)", { kind: str, count: num }, ["kind"]],
    ["fire_staff", "Lets staff go, which saves their wages", { kind: str, count: num }, ["kind"]],
    ["place_toilets", "Builds toilets, about £225 each, free to use", { count: num, near: str }, []],
    ["build_path", "Lays new footpaths, over water and around hills too. from and to: two places to join up, such as a ride's name, '<ride> exit' or 'park entrance'. Only to: joins that place to the rest of the park. Neither: the game itself finds the best new ways round the crowd, count says how many (1 to 4, normally 2), near keeps them close to a place. About £12 per tile, so £150 to £500 each", { from: str, to: str, near: str, count: num }, []],
    ["widen_path", "Makes a path wider. count: tiles to add, normally 12. About £12 each. Spreads guests out less than build_path, so only when the player asks for wider paths", { near: str, count: num }, []],
    ["remove_path", "Takes away a piece of path that nobody needs. The game refuses when it would cut something off. count: the most tiles to take", { near: str, count: num }, ["near"]],
    ["place_on_paths", "Puts things along paths: bench, bin, lamp, fountain, or tv for queues. About £5 to £30 each. Bins and benches keep litter and tired guests down", { what: str, near: str, count: num }, ["what"]],
    ["plant", "Plants trees, flowers, bushes, fountains or statues beside paths. About £10 to £50 each", { what: str, near: str, count: num }, ["what"]],
    ["borrow_money", "Takes a bigger bank loan, in steps of £1000. Costs interest every month", { amount: num }, ["amount"]],
    ["repay_loan", "Pays back part of the loan, in steps of £1000", { amount: num }, ["amount"]],
    ["set_research", "How much to spend on inventing new rides and stalls: none £0, minimum £100, normal £200, maximum £400 a month. focus: transport, gentle, rollercoaster, thrill, water, shop, scenery", { level: str, focus: { type: "array", items: str } }, []],
    ["advertise", "Runs a campaign that brings guests in. campaign: park advert £350 a week, ride advert £200 a week, free ride vouchers £50 a week", { campaign: str, weeks: num, ride: any }, ["campaign"]],
    ["set_entrance_fee", "Changes the price of entry, only where the park charges for entry", { price: num }, ["price"]],
    ["open_park", "Opens or closes the whole park", { open: bool }, ["open"]],
    ["game_speed", "Makes time run faster or slower, 1 to 4", { speed: num }, ["speed"]],
    ["show", "Moves the camera to a ride, stall or place", { what: str }, ["what"]],
  ].map(([name, description, properties, required]) => ({ name, description, inputSchema: { ...obj(properties), required }, outputSchema: obj({ ok: bool }) })) ];
