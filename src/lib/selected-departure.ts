/** The travel date picked in the booking card, so the itinerary PDF can show it. */
export type SelectedDeparture = { date: string; price?: number };

let current: SelectedDeparture | undefined;

export function setSelectedDeparture(value: SelectedDeparture | undefined) {
  current = value;
}

export function getSelectedDeparture() {
  return current;
}
