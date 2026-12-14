export const BASE = `root = Coaster("Magma Drop", [station, lift, drop, loop, turn, home])
station = Station(6)
lift = Lift(30)
drop = Drop(28, "steep")
loop = Loop()
turn = Turn("left")
home = ReturnToStation()`;
export const EDIT = `lift = Lift(45)
drop = Drop(43, "steep")`;
export const OTHER = `root = Coaster("Frost Serpent", [station, t1, lift, t2, drop, hop, t3, dip, home])
station = Station(5)
t1 = Turn("right")
lift = Lift(24)
t2 = Turn("right")
drop = Drop(22, "steep")
hop = Lift(6)
t3 = Turn("right")
dip = Drop(6, "gentle")
home = ReturnToStation()`;
