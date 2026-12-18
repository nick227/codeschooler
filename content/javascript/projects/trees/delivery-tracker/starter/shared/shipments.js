// Seed data for the simulated shipment API.
export const SHIPMENTS = [
  {
    id: 'DT-1001', recipient: 'Ada Park', city: 'Portland', status: 'in_transit', eta: '2026-12-21',
    events: [
      { at: '2026-12-16 09:10', label: 'Label created' },
      { at: '2026-12-17 14:32', label: 'Departed Oakland hub' },
      { at: '2026-12-18 06:05', label: 'Arrived at Portland depot' },
    ],
  },
  {
    id: 'DT-1002', recipient: 'Ben Ortiz', city: 'Denver', status: 'delivered', eta: '2026-12-17',
    events: [
      { at: '2026-12-15 11:00', label: 'Label created' },
      { at: '2026-12-16 08:45', label: 'Out for delivery' },
      { at: '2026-12-17 13:20', label: 'Delivered to front desk' },
    ],
  },
  {
    id: 'DT-1003', recipient: 'Ada Lin', city: 'Austin', status: 'delayed', eta: null,
    events: [
      { at: '2026-12-14 16:00', label: 'Label created' },
      { at: '2026-12-16 21:15', label: 'Held at Dallas hub: weather' },
    ],
  },
  {
    id: 'DT-1004', recipient: 'Chen Wu', city: 'Boston', status: 'out_for_delivery', eta: '2026-12-18',
    events: [
      { at: '2026-12-16 10:30', label: 'Label created' },
      { at: '2026-12-18 07:40', label: 'Out for delivery' },
    ],
  },
];
