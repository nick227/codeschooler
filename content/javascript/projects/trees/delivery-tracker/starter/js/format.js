// Plain functions: they take values and return text. Nothing here owns state
// or a resource, so a class would add nothing.
const STATUS_LABELS = {
  label_created: 'Label created',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  delayed: 'Delayed',
};

export function formatStatus(status) {
  return STATUS_LABELS[status] ?? 'Unknown status';
}

export function formatEta(shipment) {
  if (shipment.status === 'delivered') return `Delivered ${shipment.eta}`;
  return shipment.eta ? `Expected ${shipment.eta}` : 'No delivery estimate yet';
}

export function formatEvent(event) {
  return `${event.at} · ${event.label}`;
}

export function formatChecks(count) {
  return count === 1 ? 'Checked once' : `Checked ${count} times`;
}
