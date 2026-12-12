// Shared by the map (app.js) and the Sky view (sky.js).

// Callsign prefix -> [operator, tail colour]
export const AIRLINES = {
  QFA: ["Qantas", "#e4002b"], QLK: ["QantasLink", "#e4002b"], QJE: ["QantasLink", "#e4002b"], JST: ["Jetstar", "#ff5a00"],
  VOZ: ["Virgin Australia", "#c8102e"], RXA: ["Rex", "#1d5fbf"], ANZ: ["Air New Zealand", "#00b2a9"],
  SIA: ["Singapore Airlines", "#f5b301"], UAE: ["Emirates", "#d71a21"], QTR: ["Qatar Airways", "#8a1538"],
  CPA: ["Cathay Pacific", "#00857c"], UAL: ["United", "#1f6fd1"], AAL: ["American", "#9aa7b5"], DAL: ["Delta", "#c8102e"],
  FJI: ["Fiji Airways", "#a05a2c"], CES: ["China Eastern", "#2b5fb4"], CSN: ["China Southern", "#1b9ad6"],
  CCA: ["Air China", "#d6002a"], CHH: ["Hainan Airlines", "#d6002a"], CXA: ["XiamenAir", "#3aa0e0"],
  JAL: ["Japan Airlines", "#d6002a"], ANA: ["All Nippon", "#2456b8"], KAL: ["Korean Air", "#5bc2e7"], AAR: ["Asiana", "#b0b0b0"],
  THA: ["Thai Airways", "#7b3fa0"], MAS: ["Malaysia Airlines", "#1d5fbf"], GIA: ["Garuda Indonesia", "#00a0a0"],
  ETD: ["Etihad", "#c79a3b"], ACA: ["Air Canada", "#e4002b"], BAW: ["British Airways", "#2456b8"], LAN: ["LATAM", "#e4006d"],
  HAL: ["Hawaiian", "#7b3fa0"], PAL: ["Philippine Airlines", "#2456b8"], CEB: ["Cebu Pacific", "#f5b301"],
  VJC: ["VietJet", "#e4002b"], HVN: ["Vietnam Airlines", "#00839b"], TGW: ["Scoot", "#ffe100"], AXM: ["AirAsia", "#e4002b"],
  XAX: ["AirAsia X", "#e4002b"], IAD: ["Indonesia AirAsia X", "#e4002b"], BTK: ["Batik Air", "#b0202b"], AIC: ["Air India", "#e4572e"],
  ALK: ["SriLankan", "#b0202b"], THY: ["Turkish Airlines", "#e4002b"], FDX: ["FedEx", "#7b3fa0"], UPS: ["UPS", "#8a5a2b"],
  TFR: ["Toll Aviation", "#3aa055"], TFX: ["Team Global Express", "#3aa055"], PFY: ["Pel-Air", "#1d5fbf"],
  FD: ["Royal Flying Doctor Service", "#e4002b"], AM: ["Air Ambulance", "#e4002b"], POL: ["Police Air Wing", "#2456b8"],
  RSCU: ["Rescue helicopter", "#ffb000"], NWK: ["Network Aviation", "#e4002b"], UTY: ["Alliance Airlines", "#1d5fbf"],
  FLYC: ["FlyPelican", "#00a0a0"], BNZ: ["Bonza", "#7b3fa0"], LNK: ["Link Airways", "#1d5fbf"],
};

// "QFA401" -> ["Qantas", "#e4002b"], or null when the callsign has no known airline prefix.
export function airlineOf(flight) {
  const m = /^([A-Z]{2,4})\d/.exec(flight);
  return (m && AIRLINES[m[1]]) || null;
}
