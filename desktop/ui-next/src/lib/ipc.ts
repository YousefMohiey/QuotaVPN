/**
 * Typed wrappers for the Rust side. Command names and argument casing match
 * `desktop/src-tauri/src/lib.rs` exactly: Tauri renames camelCase JS keys to
 * snake_case Rust params, so `appsMode` here is `apps_mode` there.
 *
 * Outside Tauri (browser preview, screenshots) every call falls back to
 * `mock.ts` so the UI can be exercised without the engine.
 */
import { invoke } from "@tauri-apps/api/core"
import { mockCall } from "./mock"

export type CmdResult = { ok: boolean; msg: string }

export type Card = {
  name: string
  uuid: string
  card_type: string
  sni: string
  wg_private: string
  wg_addr: string
  registered: boolean
}

export type UiState = {
  server_ip: string
  cards: Card[]
  version: string
  update_channel: string
}

/** One member of a space, as the coordinator last reported it. */
export type SpaceMember = {
  id: string
  name: string
  address: string
  online: boolean
  self_pc: boolean
  owner: boolean
  last_seen: number
}

/** A space this install belongs to. The private key and token stay in Rust. */
export type Space = {
  id: string
  name: string
  address: string
  subnet: string
  owner: boolean
  invite: string
  mode: string
  members: SpaceMember[]
  online: number
}

export type SpacesState = {
  spaces: Space[]
  active: string
  /** The space the live tunnel actually carries, empty when none. */
  tunnel_space: string
  tunnel_on: boolean
}

/** Diagnostic result: can this PC reach the peer without the relay? */
export type SpaceProbe = {
  direct: boolean
  rtt_ms: number | null
  self_endpoint: string
  peer_endpoint: string
  note: string
}

/** The persistent direct LAN adapter, separate from the relay tunnel. */
export type DirectStatus = {
  running: boolean
  starting: boolean
  space: string
  peer: string
  address: string
  adapter: string
  error: string
}

/** The OpenRad engine state behind the one-button LAN. */
export type OpenRadStatus = {
  node_name?: string
  rid?: number
  phase?: string
  error?: string | null
  snapshot?: {
    vip?: string
    interface_ready?: boolean
    peers?: Record<string, unknown>
    networks?: Array<{ name: string; network_id: string }>
  }
}

/** One live LAN peer, already cleaned of stale identities by the backend. */
export type OpenRadPeer = {
  rid: string
  name: string
  vip: string
  connected: boolean
  transport: string | null
  rtt_ms: number | null
}

/** One QuotaSpace space. Each is its own OpenRad network, so its peers and
    broadcast domain are isolated from every other space. The password never
    reaches the UI; the invite code carries it to the other PC. */
export type LanSpace = {
  id: string
  name: string
  network: string
  owner: boolean
  default: boolean
  invite: string
}

/** Read-only state of one card. `ok` is false when the server refused or the
    PC could not reach it; `message` carries the server's own sentence. */
export type CardStatus = {
  imported: boolean
  uuid: string
  ok: boolean
  state: string
  registered: boolean
  message: string
}

/** An import stores the credential locally and returns the card it belongs to. */
export type CardImportResult = CmdResult & { uuid: string }

/// Local management credential state for a card. `unreadable` means the
/// sealed store is present but this Windows user cannot open it.
export type CredentialState = "present" | "missing" | "unreadable" | "none"

export type TunnelState = { running: boolean; error: string }
export type TrafficState = { rx: number; tx: number }
export type UpdateInfo = { current: string; latest: string; available: boolean; url: string; notes: string }
export type NetInfo = { ip: string; isp: string; place: string }
export type WeChallenge = { interaction: boolean; image: string }
export type WeLogin = { customer: string }
export type WeBucket = { label: string; item: string; total: number; remain: number }
export type WeUnit = { offer: string; total: number; used: number; remain: number; buckets: WeBucket[] }

export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window

/** Per-app icons as base64 PNGs, pulled straight from the executables.
    An empty string means the backend could not read one. */
export type AppIcon = { pkg: string; png: string }
export const appIcons = (pkgs: string[]): Promise<AppIcon[]> => call<AppIcon[]>("app_icons", { pkgs })

/** Exit-address facts for the speed page, resolved backend-side. */
export const netInfo = (): Promise<NetInfo | null> => call<NetInfo | null>("net_info")

/** The public speed-test server list as raw JSON (CORS-free, backend-side). */
export const speedServers = (): Promise<string | null> => call<string | null>("speed_servers")

/** Speed measurement, backend-side: any host, and honest byte/ack accounting. */
export const speedLatency = (url: string, probes: number): Promise<number[]> =>
  call<number[]>("speed_latency", { url, probes })

/** Whether the server works end to end (redirects followed), not just answers. */
export const speedReach = (url: string): Promise<boolean> => call<boolean>("speed_reach", { url })

/** Result of one throughput measurement: Mbps, or why it measured nothing. */
export type SpeedOut = { mbps: number | null; note: string }

/** A device seen on the local network. */
export type LanDevice = {
  ip: string
  mac: string
  name: string
  self_pc: boolean
  source: string
  protected: boolean
  protected_always: boolean
  /** Proven in the latest sample. False means seen a moment ago, not gone. */
  live?: boolean
}

/** Who is on this network. Scans the subnet and reads the neighbour table. */
export const lanKnown = (): Promise<LanDevice[]> => call<LanDevice[]>("lan_known")
/** Wake sleeping devices in the background; the list stays on screen. */
export const lanScan = (): Promise<boolean> => call<boolean>("lan_scan")

/** The wire this machine sits on, or null when the driver is missing. */
export type LanWire = { device: string; adapter: string; mac: string; ip: string; gateway_ip: string; gateway_mac: string }
export const lanWire = (): Promise<LanWire | null> => call<LanWire | null>("lan_wire")

export const lanStart = (ip: string, mac: string, blocked: boolean): Promise<boolean> =>
  call<boolean>("lan_start", { ip, mac, blocked })

export const lanStop = (): Promise<boolean> => call<boolean>("lan_stop")

/** Route one device through the tunnel with nothing installed on it. */
export const lanRouteDevice = (ip: string, mac: string): Promise<unknown> =>
  call<unknown>("lan_route_device", { ip, mac })

/** Hand a routed device back to the router. */
export const lanUnrouteDevice = (): Promise<boolean> => call<boolean>("lan_unroute_device")

/** Every fact that decides whether routing a device can work, as readable lines. */
export const lanRouteDiagnose = (ip?: string, mac?: string): Promise<string[]> =>
  call<string[]>("lan_route_diagnose", { ip: ip ?? null, mac: mac ?? null })

/** Is Npcap present? Only one-click ARP claiming still needs it: watching,
    limiting, blocking and routing run on the driver the app ships. */
export const lanClaimReady = (): Promise<boolean> => call<boolean>("lan_claim_ready")


/** Download and install the packet driver, then report whether it worked. */
export const lanInstallNpcap = (): Promise<string> => call<string>("lan_install_npcap")

/** Which device is routed right now, if any. */
export const lanRoutedDevice = (): Promise<{ ip: string; mac: string } | null> =>
  call<{ ip: string; mac: string } | null>("lan_routed_device")

/** Keep a device out of reach of the controls, or let it back in. */
export const lanProtect = (mac: string, on: boolean): Promise<boolean> =>
  call<boolean>("lan_protect", { mac, on })

export type LanStatus = {
  ip: string
  mac: string
  down_kbps: number
  up_kbps: number
  blocked: boolean
  up_bytes: number
  down_bytes: number
}

export const lanStatus = (): Promise<LanStatus | null> => call<LanStatus | null>("lan_status")

export const openPage = (url: string): Promise<boolean> => call<boolean>("open_page", { url })
export const pipelineReady = (): Promise<boolean> => call<boolean>("pipeline_ready")

export const routerLink = (user: string, pass: string): Promise<boolean> =>
  call<boolean>("router_link", { user, pass })
export const routerStatus = (): Promise<boolean> => call<boolean>("router_status")
export const routerAutoLink = (): Promise<boolean> => call<boolean>("router_autolink")
export const routerUnlink = (): Promise<boolean> => call<boolean>("router_unlink")

export type LanGuard = { watching: boolean; attacker_mac: string; attacker_ip: string; hits: number }
export const lanGuard = (): Promise<LanGuard> => call<LanGuard>("lan_guard")

export const lanLimits = (down_kbps: number, up_kbps: number): Promise<boolean> =>
  call<boolean>("lan_limits", { downKbps: down_kbps, upKbps: up_kbps })

/** Block or unblock the device that is already under control. */
export const lanBlock = (on: boolean): Promise<boolean> => call<boolean>("lan_block", { on })

/** Copy the bundled packet driver into place and report both drivers. */
export type LanPrepare = { windivert: boolean; npcap: boolean; detail: string }
export const lanPrepare = (): Promise<LanPrepare> => call<LanPrepare>("lan_prepare")

/** The router's own client table, names included. */
export type RouterClient = { name: string; ip: string; mac: string }
export const routerClients = (): Promise<RouterClient[]> => call<RouterClient[]>("router_clients")

export const lanDevices = (): Promise<LanDevice[]> => call<LanDevice[]>("lan_devices")

/** Watch every device at once. Their traffic is counted, never dropped. */
export const lanMonitorStart = (): Promise<boolean> => call<boolean>("lan_monitor_start")
export const lanMonitorStop = (): Promise<boolean> => call<boolean>("lan_monitor_stop")
export const lanMonitorActive = (): Promise<boolean> => call<boolean>("lan_monitor_active")
/** One device's counters since the watch began. Keyed by MAC, because an
    address moves and a hardware address does not; `mac` is empty for a device
    the neighbour table never resolved, and that bucket is keyed by `ip`. */
export type LanTraffic = { mac: string; ip: string; up: number; down: number }
export const lanTraffic = (): Promise<LanTraffic[]> => call<LanTraffic[]>("lan_traffic")

/** Everything the Network screen polls, in one payload, so its tick is one
    round trip and the roster, the router and the controlled device cannot
    disagree. */
export type NetworkSnapshot = {
  guard: LanGuard
  driver_ready: boolean
  /// Whether a claim frame can be forged. The one thing Npcap is still for.
  claim_ready: boolean
  router_linked: boolean
  devices: LanDevice[]
  active: LanStatus | null
  ts: number
}

export const networkSnapshot = async (): Promise<NetworkSnapshot> => {
  if (isTauri()) return invoke<NetworkSnapshot>("network_snapshot")
  // The browser demo has no backend, so compose the same shape from the mocks:
  // the screen still makes one call, and the demo shows the same payload.
  const [guard, driver_ready, claim_ready, router_linked, devices, active] =
    await Promise.all([
      call<LanGuard>("lan_guard"),
      call<boolean>("pipeline_ready"),
      call<boolean>("lan_claim_ready"),
      call<boolean>("router_status"),
      call<LanDevice[]>("lan_devices"),
      call<LanStatus | null>("lan_status"),
    ])
  return { guard, driver_ready, claim_ready, router_linked, devices, active, ts: Date.now() }
}

/** What the tunnel is carrying, heaviest first. Session scoped and in memory:
    the backend refreshes it every two seconds and it resets on reconnect, so
    poll it no faster than the screen needs and never present it as history. */
export type Destination = { process: string; host: string; up: number; down: number }

export const tunnelDestinations = async (): Promise<Destination[]> => {
  if (isTauri()) return invoke<Destination[]>("tunnel_destinations")
  // The browser demo has no engine, so it answers from the mock like every
  // other call: one path, one shape, and the screen renders the same.
  return call<Destination[]>("tunnel_destinations")
}

/** Really stop a measurement: kills the cli and ends the built-in loops. */
export const speedCancel = (): Promise<boolean> => call<boolean>("speed_cancel")

export const speedDown = (urls: string[], seconds: number): Promise<SpeedOut> =>
  call<SpeedOut>("speed_down", { urls, seconds })

export const speedUp = (url: string, seconds: number, chunkMb = 2): Promise<SpeedOut> =>
  call<SpeedOut>("speed_up", { url, seconds, chunkMb })

/** Live Mbps during a run. Returns the unsubscribe. */
export async function onSpeedTick(cb: (mbps: number) => void): Promise<() => void> {
  if (!isTauri()) return () => {}
  const { listen } = await import("@tauri-apps/api/event")
  return listen<number>("speed-tick", (e) => cb(e.payload))
}

/** Which half of the official client's run is active ("download"/"upload"). */
export async function onSpeedPhase(cb: (phase: string) => void): Promise<() => void> {
  if (!isTauri()) return () => {}
  const { listen } = await import("@tauri-apps/api/event")
  return listen<string>("speed-phase", (e) => cb(e.payload))
}

/** Values as each phase finalizes: ping and jitter the moment they are
 *  measured, download the moment its phase ends. Nothing waits for the end
 *  of the whole run. */
export async function onSpeedResult(
  cb: (part: Partial<{ ping: number; jitter: number; down: number; up: number }>) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {}
  const { listen } = await import("@tauri-apps/api/event")
  return listen<Partial<{ ping: number; jitter: number; down: number; up: number }>>(
    "speed-result",
    (e) => cb(e.payload),
  )
}

/** What the official speedtest.net client reports for one run. */
export type CliSpeed = {
  ping_ms: number | null
  jitter_ms: number | null
  down_mbps: number | null
  up_mbps: number | null
  server_name: string | null
  server_location: string | null
  server_country: string | null
  server_host: string | null
  isp: string | null
  result_url: string | null
}

/** True once the client binary is fetched and usable (first call downloads it). */
export const speedtestCliReady = (): Promise<boolean> => call<boolean>("speedtest_cli_ready")

/** One full test through the official client, with live speed-phase/tick events. */
export const speedtestCli = (): Promise<CliSpeed | null> => call<CliSpeed | null>("speedtest_cli")

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) return invoke<T>(cmd, args)
  return mockCall<T>(cmd, args)
}

export const api = {
  state: () => call<UiState>("get_state"),
  lanKnown: (): Promise<LanDevice[]> => call<LanDevice[]>("lan_known"),
  lanScan: (): Promise<boolean> => call<boolean>("lan_scan"),
  lanWire: (): Promise<LanWire | null> => call<LanWire | null>("lan_wire"),
  lanStart: (ip: string, mac: string, blocked: boolean): Promise<boolean> =>
    call<boolean>("lan_start", { ip, mac, blocked }),
  lanStop: (): Promise<boolean> => call<boolean>("lan_stop"),
  lanProtect: (mac: string, on: boolean): Promise<boolean> => call<boolean>("lan_protect", { mac, on }),
  lanRouteDevice: (ip: string, mac: string): Promise<unknown> => call<unknown>("lan_route_device", { ip, mac }),
  lanUnrouteDevice: (): Promise<boolean> => call<boolean>("lan_unroute_device"),
  lanRoutedDevice: (): Promise<{ ip: string; mac: string } | null> => call<{ ip: string; mac: string } | null>("lan_routed_device"),
  lanClaimReady: (): Promise<boolean> => call<boolean>("lan_claim_ready"),
  lanRouteDiagnose: (ip?: string, mac?: string): Promise<string[]> =>
    call<string[]>("lan_route_diagnose", { ip: ip ?? null, mac: mac ?? null }),
  lanInstallNpcap: (): Promise<string> => call<string>("lan_install_npcap"),
  lanMonitorStart: (): Promise<boolean> => call<boolean>("lan_monitor_start"),
  lanMonitorStop: (): Promise<boolean> => call<boolean>("lan_monitor_stop"),
  lanMonitorActive: (): Promise<boolean> => call<boolean>("lan_monitor_active"),
  lanTraffic: (): Promise<LanTraffic[]> => call<LanTraffic[]>("lan_traffic"),
  networkSnapshot: (): Promise<NetworkSnapshot> => networkSnapshot(),
  tunnelDestinations: (): Promise<Destination[]> => tunnelDestinations(),
  lanStatus: (): Promise<LanStatus | null> => call<LanStatus | null>("lan_status"),
  lanGuard: (): Promise<LanGuard> => call<LanGuard>("lan_guard"),
  openPage: (url: string): Promise<boolean> => call<boolean>("open_page", { url }),
  pipelineReady: (): Promise<boolean> => call<boolean>("pipeline_ready"),
  routerLink: (user: string, pass: string): Promise<boolean> => call<boolean>("router_link", { user, pass }),
  routerStatus: (): Promise<boolean> => call<boolean>("router_status"),
  routerAutoLink: (): Promise<boolean> => call<boolean>("router_autolink"),
  routerUnlink: (): Promise<boolean> => call<boolean>("router_unlink"),
  routerClients: (): Promise<RouterClient[]> => call<RouterClient[]>("router_clients"),
  lanLimits: (down_kbps: number, up_kbps: number): Promise<boolean> =>
    call<boolean>("lan_limits", { downKbps: down_kbps, upKbps: up_kbps }),
  lanBlock: (on: boolean): Promise<boolean> => call<boolean>("lan_block", { on }),
  lanPrepare: (): Promise<LanPrepare> => call<LanPrepare>("lan_prepare"),
  lanDevices: (): Promise<LanDevice[]> => call<LanDevice[]>("lan_devices"),
  importCredential: (text: string, kind?: string) =>
    call<CardImportResult>("import_credential", { text, kind: kind ?? null }),
  provisionCard: () => call<CardImportResult>("provision_card"),
  credentialState: (uuid: string) => call<CredentialState>("credential_state", { uuid }),
  repairCredential: (uuid: string, text: string) =>
    call<CmdResult>("repair_credential", { uuid, text }),
  cardStatus: (uuid?: string) => call<CardStatus>("card_status", { uuid: uuid ?? null }),
  forgetCard: (uuid: string) => call<CmdResult>("forget_card", { uuid }),
  setCardSni: (uuid: string, sni: string) => call<CmdResult>("set_card_sni", { uuid, sni }),
  copyCard: (uuid: string) => call<CmdResult>("copy_card", { uuid }),
  spacesState: () => call<SpacesState>("spaces_state"),
  spacesApi: () => call<string>("spaces_api"),
  setSpacesApi: (url: string) => call<string>("set_spaces_api", { url }),
  spaceDeviceName: () => call<string>("space_device_name"),
  spaceCreate: (name: string, password: string, deviceName: string) =>
    call<SpacesState>("space_create", { name, password, deviceName }),
  spaceJoin: (code: string, password: string, deviceName: string) =>
    call<SpacesState>("space_join", { code, password, deviceName }),
  spaceRefresh: (id: string) => call<SpacesState>("space_refresh", { id }),
  spaceProbe: (id: string, peerId: string) => call<SpaceProbe>("space_probe", { id, peerId }),
  spaceDirectStart: (id: string, peerId: string) =>
    call<DirectStatus>("space_direct_start", { id, peerId }),
  spaceDirectStop: () => call<DirectStatus>("space_direct_stop"),
  spaceDirectStatus: () => call<DirectStatus>("space_direct_status"),
  spaceActivate: (id: string) => call<SpacesState>("space_activate", { id }),
  spaceLeave: (id: string) => call<SpacesState>("space_leave", { id }),
  spaceDelete: (id: string) => call<SpacesState>("space_delete", { id }),
  spaceRotate: (id: string) => call<SpacesState>("space_rotate", { id }),
  spaceSetMode: (id: string, mode: "l2" | "l3") =>
    call<SpacesState>("space_set_mode", { id, mode }),
  openradConnect: (spaceId?: string) =>
    call<OpenRadStatus>("openrad_connect", { spaceId: spaceId ?? null }),
  openradSwitch: (spaceId: string) => call<OpenRadStatus>("openrad_switch", { spaceId }),
  openradDisconnect: () => call<void>("openrad_disconnect"),
  openradStatus: () => call<OpenRadStatus>("openrad_status"),
  openradPeers: () => call<OpenRadPeer[]>("openrad_peers"),
  openradSpaces: () => call<LanSpace[]>("openrad_spaces"),
  openradCreateSpace: (name: string) => call<LanSpace>("openrad_create_space", { name }),
  openradJoinSpace: (invite: string) => call<LanSpace>("openrad_join_space", { invite }),
  openradDeleteSpace: (id: string) => call<void>("openrad_delete_space", { id }),
  openradLeaveSpace: (id: string) => call<void>("openrad_leave_space", { id }),
  spaceKick: (id: string, memberId: string) =>
    call<SpacesState>("space_kick", { id, memberId }),
  copyToClipboard: (text: string) => call<boolean>("copy_text", { text }),
  platform: () => call<string>("platform"),
  killSwitchState: () => call<{ armed: boolean; blocked: boolean }>("kill_switch_state"),
  killSwitchSet: (on: boolean) => call<boolean>("kill_switch_set", { on }),
  killSwitchRelease: () => call<boolean>("kill_switch_release"),
  start: (uuid: string, appsMode: string, apps: string[], transport: string, voice?: boolean) =>
    call<CmdResult>("tunnel_start", { uuid, appsMode, apps, transport, voice }),
  stop: () => call<CmdResult>("tunnel_stop"),
  setupHelper: () => call<CmdResult>("setup_helper"),
  status: () => call<TunnelState>("tunnel_status"),
  tunnelHealth: () => call<number>("tunnel_health"),
  processRunning: (name: string) => call<boolean>("process_running", { name }),
  gameRunning: () => call<boolean>("game_running"),
  autostartGet: () => call<boolean>("autostart_get"),
  autostartSet: (on: boolean) => call<unknown>("autostart_set", { on }),
  traffic: () => call<TrafficState>("tunnel_traffic"),
  log: () => call<string>("tunnel_log"),
  apps: () => call<string>("tunnel_apps"),
  resolveHost: (host: string) => call<string>("resolve_host", { host }),
  probeTunnel: () => call<CmdResult>("tunnel_probe"),
  checkUpdate: () => call<UpdateInfo>("check_update"),
  applyUpdate: () => call<string>("apply_update"),
  setUpdateChannel: (channel: string) => call<unknown>("set_update_channel", { channel }),
  weQuotaChallenge: (identifier: string) =>
    call<WeChallenge>("we_quota_challenge", { identifier }),
  weQuotaLogin: (landline: string, password: string, code: string) =>
    call<WeLogin>("we_quota_login", { landline, password, code }),
  weQuotaUsage: (acct: string) => call<WeUnit[]>("we_quota_usage", { acct }),
  weQuotaLogout: () => call<unknown>("we_quota_logout"),
}
