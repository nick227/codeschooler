// A tiny in-memory database for the simulated server. Complete.
// Data lives as long as the preview is running and resets when it reloads.
// Every read returns copies, so route handlers cannot change stored records
// by accident.

export function createDatabase(seed) {
  const services = seed.services.map((service) => ({ ...service }));
  const incidents = [];
  let nextIncident = 1;

  return {
    listServices: () => services.map((service) => ({ ...service })),
    findService(id) {
      const service = services.find((item) => item.id === id);
      return service ? { ...service } : null;
    },
    updateService(id, changes) {
      const service = services.find((item) => item.id === id);
      if (!service) return null;
      Object.assign(service, changes);
      return { ...service };
    },
    listIncidents: () => incidents.slice().reverse().map((incident) => ({ ...incident })),
    insertIncident(data) {
      const incident = { id: `inc-${nextIncident}`, ...data };
      nextIncident += 1;
      incidents.push(incident);
      return { ...incident };
    },
  };
}
