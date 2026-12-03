import { WaziGateApiUrl, withBasePath } from '../constants/index.ts';  

const URL = WaziGateApiUrl + "/apps/waziup.wazigate-system/";

async function failResp(resp: Response) {
  const text = await resp.text();
  throw `There was an error calling the API.\nThe server returned (${resp.status}) ${resp.statusText}.\n\n${text}`;
}

/*--------------*/
function getTokenExpiry(token: string): number{
    if(!token) return 0;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.exp * 1000
    } catch (error) {
        console.log("Failed to parse token: ",error)
        return 0
    }
}
function isTokenExpiringSoon(token: string, buffer: number = 180000): boolean{
    const expiry = getTokenExpiry(token);
    return Date.now() >= (expiry - buffer)
}
export async function tokenChecker(token: string | null){
    if(!token) return ''
    if (isTokenExpiringSoon(token as string)) {
        try {
            const tokenResp = await fetch(WaziGateApiUrl+'/auth/retoken', {
                method: "POST",
                headers: {
                    'Authorization': 'Bearer ' + token,
                }
            });
            if (!tokenResp.ok) {
                throw new Error(`Failed to refresh token: ${tokenResp.statusText}`);
            }
            
            const tokenText: string = await tokenResp.json();
            sessionStorage.setItem('token',tokenText)
            window.wazigate.setToken(tokenText)
        } catch (error) {
            console.error("Error refreshing token", error);
            throw "Failed to refresh token. Please log in again.";
        }
    }
}
export async function internet() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "internet", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}
/*--------------*/

export async function getTime() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "time", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

/*-------------- */

export async function getTimezones() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "timezones", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export async function getTimezone() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "timezone", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export async function getTimezoneAuto() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "timezone/auto", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export async function setTimezone(data: string) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "timezone", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
        body: JSON.stringify(data),
    });
    if (!resp.ok) await failResp(resp);
    return await resp.text();
    // return await resp.json();
}

/*-------------- */

// export type knownDevices = "wlan0" | "eth0" | string;

export type Devices = Record<string, Device>;


export interface VPNStatus {
	connected: boolean
	message: string
	error?: string
}

export async function getNetworkDevices(): Promise<Devices> {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "net", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}
export async function enableDisableVPN(enable: boolean): Promise<VPNStatus> {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + `net/vpn`, {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + token,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            enabled: enable,
        })
    });
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}
export async function getVpnStatus(): Promise<VPNStatus> {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + `net/vpn`, {  headers: {Authorization: 'Bearer ' + token},});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}
//

export type APInfo = {
    SSID: string;
    available: boolean;
    device: string;
    ip: string;
    password: string;
};

// export async function getAPInfo(): Promise<APInfo> {
//   const resp = await fetch(URL + "net/wifi/ap");
//   if (!resp.ok) await failResp(resp);
//   return await resp.json();
// }

export type AccessPointRequest = {
    ssid?: string,
    password?: string
}

export async function setAPInfo(r: AccessPointRequest) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "net/wifi/ap", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
        body: JSON.stringify(r),
    });
    if (!resp.ok) await failResp(resp);
    return;
}

//

export async function setAPMode() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "net/wifi/mode/ap", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
    });
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

//

export type AccessPoint = {
    ssid: string;
    freq: number,
    strength: number,
    flags: number,
    hwAddress: string,
    maxBitrate: number,
    mode: number,
    rsnFlags: number,
    wpaFlags: number,
};

export async function getWiFiScan(): Promise<AccessPoint[]> {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "net/wifi/scan", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export type WifiReq = {
    ssid: string,
    autoConnect: boolean,
    password?: string,
}

export async function setWiFiConnect(r: WifiReq) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "net/wifi", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
        body: JSON.stringify(r),
    });
    if (!resp.ok) await failResp(resp);
}

export async function removeWifi(ssid: string) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "net/wifi", {
        method: "DELETE",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
        body: JSON.stringify({ssid}),
    });
    if (!resp.ok) await failResp(resp);
}

//

type IP4AddressData = {
    Address: string,
    Prefix: number
}

type IP4RouteData = {
    Destination: string,
    Prefix: number,
    NextHop: string,
    Metric: number,
    AdditionalAttributes: Record<string, string>
}

type IP4NameserverData = {
  Address: string
}

export type Connection = {
    "802-11-wireless"?: {
        ssid: string,
    },
    connection: {
        id: string,
        uuid: string,
        type: string,
    }
}

export type Device = {
    Interface: string,
    "IP interface": string,
    State: string,
    IP4Config: {
        Addresses: IP4AddressData[], 
        Routes: IP4RouteData[]
        Nameservers: IP4NameserverData[]
        Domains: string[],
    },
    AvailableConnections: Connection[],
    stateReason?: string ,
    ActiveConnectionId?: string,
    ActiveConnectionUUID?: string,
}

// First IPv4 address of a device, '' if it has none. A device can have an
// IP4Config with an empty Addresses list (e.g. eth0 without a DHCP lease or
// cable), so Addresses[0] must not be read unchecked: one undefined access
// during render blanks the whole dashboard.
export function ip4AddressOf(dev?: Device | null): string {
    return dev?.IP4Config?.Addresses?.[0]?.Address ?? '';
}

export async function getWlanDevice(): Promise<Device> {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "net/wifi", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

//

export type UsageInfo = {
  cpu_usage: string;
  disk: {
    available: string;
    device: string;
    mountpoint: string;
    percent: string;
    size: string;
    used: string;
  };
  mem_usage: {
    total: string;
    used: string;
  };
  temp: string;
};

export async function getUsageInfo(): Promise<UsageInfo> {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "usage", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

//

export type cInfo = {
  Id: string;
  Names: string[];
  State: string;
  Status: string;
  Image: string;
};

export async function getAllContainers(): Promise<cInfo[]> {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "docker", {headers: {Authorization: 'Bearer ' + token}});
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export async function getContainer(id: string): Promise<cInfo> {
    const all = await getAllContainers();
    const container = all.find(c => c.Id == id);
    if (!container) throw "Container not found";
    return container;
}

export async function setContainerAction(id: string, action: string) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "docker/" + id + "/" + action, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
    });
    if (!resp.ok) await failResp(resp);
    return await resp.text();
    // return await resp.json();
}

export async function getContainerLogs(id: string, tail: number) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "docker/" + id + "/logs/" + tail.toString(), {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return await resp.text();
}

export async function dlContainerLogs(id: string) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "docker/" + id + "/logs", {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return resp;
}

//

export async function doUpdate() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "update", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
    });
    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export async function getUpdateStatus() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "update/status", {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export async function getVersion() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(withBasePath("version"), {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return await resp.text();
}

export async function getBuildNr() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(withBasePath("/buildnr"), {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return await resp.text();
}

//

export async function getAllSensors() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "sensors", {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export async function getSensorValue(name: string) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "sensors/" + name, {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

//

export async function getBlackout() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "blackout", {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

//

export async function getConf() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "conf", {headers: {Authorization: 'Bearer ' + token}});

    if (!resp.ok) await failResp(resp);
    return await resp.json();
}

export async function setConf(data: { fan_trigger_temp:number,oled_halt_timeout:number }) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "conf", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
        body: JSON.stringify(data),
    });
    if (!resp.ok) await failResp(resp);
    return await resp.text();
    // return await resp.json();
}

export async function setTime(data: string) {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "time", {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
        body: JSON.stringify(data),
    });
    if (!resp.ok) await failResp(resp);
    return await resp.text();
    // return await resp.json();
}

//

export async function shutdown() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "shutdown", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
    });
    if (!resp.ok) await failResp(resp);
    return await resp.text();
    // return await resp.json();
}

export async function reboot() {
    const token = window.sessionStorage.getItem("token");
    await tokenChecker(token)
    const resp = await fetch(URL + "reboot", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": 'Bearer ' + token
        },
    });
    if (!resp.ok) await failResp(resp);
    return await resp.text();
    // return await resp.json();
}



//

/*--------------*/

export type ImportMode = 'merge' | 'replace';

/** Summary returned by POST /importtree (see api/import.go). */
export interface ImportReport {
  mode: ImportMode;
  devicesCreated: number;
  devicesMerged: number;
  devicesReplaced: number;
  sensorsCreated: number;
  actuatorsCreated: number;
  valuesImported: number;
  valuesSkipped: number;
  errors: string[];
}

/** Uploads a ZIP archive created by "Export as CSV files tree" (GET /exporttree). */
export async function importTree(file: File, mode: ImportMode): Promise<ImportReport> {
  await tokenChecker(window.sessionStorage.getItem("token"));
  const token = window.sessionStorage.getItem("token"); // might have been refreshed
  const resp = await fetch(WaziGateApiUrl + "/importtree?mode=" + mode, {
    method: "POST",
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/zip',
    },
    body: file,
  });
  if (!resp.ok) await failResp(resp);
  return await resp.json();
}
