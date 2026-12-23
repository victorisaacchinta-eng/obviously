# What a real model needs to take the place of a grey head

The fights do not know what a head looks like. They move a pivot, open a jaw by an angle, and test simple shapes. So a real model can go in without touching a rule, if it follows this page. 1 unit is 1 metre. The hero is 1.8 m. Plus z is where the head looks, plus y is up.

| Head | Real size in the game | Pivot (0, 0, 0) | Parts that move | Hit area, never changes | Triangles close / middle / far |
|---|---|---|---|---|---|
| Sloth | Hill 46 m high, about 150 m wide, 116 m deep. The eye is 42 m wide, its middle 11.5 m above the valley, in the slope towards the house | Middle of the hill on the valley floor, at (-22, 0, -178) | Whole hill up and down (31 m), eyelid, pupil, breathing about 1 m. It drops 18.6 m in three jolts at the end | Height function `Hill.top(x, z)`: the player walks on it, so the visible ground has to stay within 0.2 m of it on the path | 80k / 15k / 3k |
| Greed | Chest 6.2 m wide, 8.6 m long, 5.9 m high when shut. Neck 5 m thick at the bottom, 3 m at the head | The hinge: middle of the back edge, where lid and box meet. The box reaches down to y = -3 | Lid turns round x at the pivot, up to 66 degrees. Head turns round y and x. Neck is a curve from the gorge to the back of the box | Ring of 3.2 m radius on the ground where it bites. Mouth point at (0, -0.6, 4.7) | 70k / 15k / 3k |
| Wrath, big | 1.5 times the size below | same | same | same, times 1.5 | shares the mesh |
| Wrath, small | Helmet 2.5 m wide, 3.7 m high with the spike, 3.9 m from the back of the head to the tip of the jaw | Middle of the skull, 1.2 m above the lowest edge of the helmet | Lower jaw turns round x at (0, -0.42, 0.35), up to 43 degrees. 13 loose swords. Neck is a curve to a point in the ground | Sphere of 2.2 m plus 2.6 times the size. Tip of the jaw at (0, -0.1, 3.2) | 70k / 15k / 3k, and one broken version of about 12 pieces |
| Envy (not built) | A copy of the hero 4.4 times as big, about 8 m, on a neck | Between the feet, on the ice | The hero's own bones | Circle of 3.4 m round the feet | 60k / 15k / 3k |
| Pride (not built) | On the skyline 268 m high, looks down | Foot of the tower | Head turns and tilts, three cords | to be decided | 70k / 15k / 3k |
| Gluttony (not built) | On the skyline 96 m high, you walk into its mouth. The opening should be at least 12 m wide and 7 m high | Middle of the lower lip, on the ground | Upper jaw closes | to be decided | 80k / 15k / 3k |
| Lust (not built) | On the skyline 178 m high | Back of the skull | Jaw, and a mask that hangs in front of it | to be decided | 70k / 15k / 3k |
| The mouth in the door | 4.7 m wide, 2.7 m high shut, 4.6 m deep. It has to fill a door of 2.7 by 2.62 m | Between the two rows of teeth, 0.5 m behind the front teeth | Upper jaw up 2.35 m, lower jaw down 1.75 m | none | 40k, only for ten seconds |

## Skyline
Every head stands in the distance as one real mesh of about 3k triangles with a rim light. Heights and places are in `PLACES` in `src/home.ts`: Gluttony 96 m, Lust 178, Envy 214, Pride 268, Wrath 168, Greed 142.

## You and Neri
| | Size | Pivot | Triangles |
|---|---|---|---|
| You | 1.8 m, standing, arms out to the side (T or A pose) so the movements fit | Between the feet | 25k to 35k / 8k |
| Neri | 1.22 m, a child of about seven | Between the feet | 15k / 5k |

The cloak of the hero is worked out live today (840 points). A model with a cloak that is part of the body would replace that and save about 1 ms of processor time per picture on the M4, but it would move less. That is a choice, not a detail.
