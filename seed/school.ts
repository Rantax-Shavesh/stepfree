import type { School } from "../lib/types";

/**
 * Cedar Grove High School is a fictional two-floor school used for the demo.
 * Coordinates live in the same 1200 x 760 space as the floor plan SVGs.
 */
export const cedarGrove: School = {
  id: "cedar-grove",
  name: "Cedar Grove High School",
  floors: [
    { level: 1, name: "Ground Floor", plan: "/floors/floor-1.svg" },
    { level: 2, name: "Upper Floor", plan: "/floors/floor-2.svg" },
  ],
  nodes: [
    // Floor 1
    { id: "f1-entrance", floor: 1, kind: "entrance", label: "Main Entrance", x: 90, y: 380 },
    { id: "f1-hall-a", floor: 1, kind: "hallway", label: "West Hallway", x: 320, y: 380 },
    { id: "f1-hall-b", floor: 1, kind: "hallway", label: "Main Hallway", x: 520, y: 380 },
    { id: "f1-hall-c", floor: 1, kind: "hallway", label: "Main Hallway", x: 720, y: 380 },
    { id: "f1-hall-d", floor: 1, kind: "hallway", label: "East Hallway", x: 920, y: 380 },
    { id: "f1-exit-east", floor: 1, kind: "exit", label: "East Exit", x: 1110, y: 380 },
    { id: "f1-office", floor: 1, kind: "room", label: "Front Office", x: 180, y: 150 },
    { id: "f1-cafeteria", floor: 1, kind: "room", label: "Cafeteria", x: 560, y: 120 },
    { id: "f1-gym", floor: 1, kind: "room", label: "Gymnasium", x: 980, y: 160 },
    { id: "f1-library", floor: 1, kind: "room", label: "Library", x: 200, y: 620 },
    { id: "f1-lab", floor: 1, kind: "room", label: "Science Lab 101", x: 900, y: 620 },
    { id: "f1-restroom", floor: 1, kind: "restroom", label: "Restroom", x: 430, y: 520 },
    { id: "f1-ramp", floor: 1, kind: "ramp", label: "South Ramp", x: 330, y: 520 },
    { id: "f1-stairs", floor: 1, kind: "stairs", label: "Stairs A", x: 560, y: 280 },
    { id: "f1-elevator", floor: 1, kind: "elevator", label: "Elevator A", x: 640, y: 280 },
    { id: "f1-elevator-b", floor: 1, kind: "elevator", label: "Elevator B", x: 860, y: 280 },

    // Floor 2
    { id: "f2-hall-a", floor: 2, kind: "hallway", label: "West Hallway", x: 320, y: 380 },
    { id: "f2-hall-b", floor: 2, kind: "hallway", label: "Main Hallway", x: 520, y: 380 },
    { id: "f2-hall-c", floor: 2, kind: "hallway", label: "Main Hallway", x: 720, y: 380 },
    { id: "f2-hall-d", floor: 2, kind: "hallway", label: "East Hallway", x: 920, y: 380 },
    { id: "f2-201", floor: 2, kind: "room", label: "Room 201", x: 180, y: 150 },
    { id: "f2-202", floor: 2, kind: "room", label: "Room 202", x: 420, y: 130 },
    { id: "f2-media", floor: 2, kind: "room", label: "Media Center", x: 720, y: 120 },
    { id: "f2-210", floor: 2, kind: "room", label: "Room 210", x: 200, y: 620 },
    { id: "f2-211", floor: 2, kind: "room", label: "Room 211", x: 480, y: 620 },
    { id: "f2-counselor", floor: 2, kind: "room", label: "Counselor's Office", x: 900, y: 620 },
    { id: "f2-restroom", floor: 2, kind: "restroom", label: "Restroom", x: 430, y: 520 },
    { id: "f2-stairs", floor: 2, kind: "stairs", label: "Stairs A", x: 560, y: 280 },
    { id: "f2-elevator", floor: 2, kind: "elevator", label: "Elevator A", x: 640, y: 280 },
    { id: "f2-elevator-b", floor: 2, kind: "elevator", label: "Elevator B", x: 860, y: 280 },
  ],
  edges: [
    // Floor 1 walking network
    { id: "e1-entrance-hall", from: "f1-entrance", to: "f1-hall-a", accessible: true, kind: "door" },
    { id: "e1-hall-ab", from: "f1-hall-a", to: "f1-hall-b", accessible: true, kind: "hallway" },
    { id: "e1-hall-bc", from: "f1-hall-b", to: "f1-hall-c", accessible: true, kind: "hallway" },
    { id: "e1-hall-cd", from: "f1-hall-c", to: "f1-hall-d", accessible: true, kind: "hallway" },
    { id: "e1-hall-exit", from: "f1-hall-d", to: "f1-exit-east", accessible: true, kind: "door" },
    { id: "e1-office", from: "f1-office", to: "f1-hall-a", accessible: true, kind: "door" },
    { id: "e1-cafeteria", from: "f1-cafeteria", to: "f1-hall-b", accessible: true, kind: "door" },
    { id: "e1-gym", from: "f1-gym", to: "f1-hall-d", accessible: true, kind: "door" },
    { id: "e1-lab", from: "f1-lab", to: "f1-hall-d", accessible: true, kind: "door" },
    { id: "e1-ramp-hall", from: "f1-ramp", to: "f1-hall-a", accessible: true, kind: "hallway" },
    { id: "e1-library-ramp", from: "f1-library", to: "f1-ramp", accessible: true, kind: "door" },
    { id: "e1-restroom", from: "f1-restroom", to: "f1-hall-b", accessible: true, kind: "door" },
    { id: "e1-stairs", from: "f1-stairs", to: "f1-hall-b", accessible: true, kind: "hallway" },
    { id: "e1-elevator", from: "f1-elevator", to: "f1-hall-b", accessible: true, kind: "hallway" },
    { id: "e1-elevator-b", from: "f1-elevator-b", to: "f1-hall-d", accessible: true, kind: "hallway" },

    // Floor 2 walking network
    { id: "e2-hall-ab", from: "f2-hall-a", to: "f2-hall-b", accessible: true, kind: "hallway" },
    { id: "e2-hall-bc", from: "f2-hall-b", to: "f2-hall-c", accessible: true, kind: "hallway" },
    { id: "e2-hall-cd", from: "f2-hall-c", to: "f2-hall-d", accessible: true, kind: "hallway" },
    { id: "e2-201", from: "f2-201", to: "f2-hall-a", accessible: true, kind: "door" },
    { id: "e2-202", from: "f2-202", to: "f2-hall-b", accessible: true, kind: "door" },
    { id: "e2-media", from: "f2-media", to: "f2-hall-c", accessible: true, kind: "door" },
    { id: "e2-210", from: "f2-210", to: "f2-hall-a", accessible: true, kind: "door" },
    { id: "e2-211", from: "f2-211", to: "f2-hall-b", accessible: true, kind: "door" },
    { id: "e2-counselor", from: "f2-counselor", to: "f2-hall-d", accessible: true, kind: "door" },
    { id: "e2-restroom", from: "f2-restroom", to: "f2-hall-b", accessible: true, kind: "door" },
    { id: "e2-stairs", from: "f2-stairs", to: "f2-hall-b", accessible: true, kind: "hallway" },
    { id: "e2-elevator", from: "f2-elevator", to: "f2-hall-b", accessible: true, kind: "hallway" },
    { id: "e2-elevator-b", from: "f2-elevator-b", to: "f2-hall-d", accessible: true, kind: "hallway" },

    // Cross-floor connections
    { id: "e-stairs-1-2", from: "f1-stairs", to: "f2-stairs", accessible: false, kind: "stairs", distance: 20 },
    { id: "e-elevator-1-2", from: "f1-elevator", to: "f2-elevator", accessible: true, kind: "elevator", distance: 40 },
    { id: "e-elevator-b-1-2", from: "f1-elevator-b", to: "f2-elevator-b", accessible: true, kind: "elevator", distance: 40 },
  ],
};

export default cedarGrove;
