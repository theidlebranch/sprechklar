import { lookup } from "node:dns";
import { BlockList, isIP } from "node:net";
import { Agent } from "undici";

const blockedV4 = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  blockedV4.addSubnet(network, bits);
}
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
const blockedV6 = new BlockList();
blockedV6.addSubnet("2001::", 23, "ipv6");
blockedV6.addSubnet("2001:db8::", 32, "ipv6");
blockedV6.addSubnet("2002::", 16, "ipv6");
blockedV6.addSubnet("3fff::", 20, "ipv6");

export function isPublicAddress(address: string) {
  const family = isIP(address);
  return family === 4 ? !blockedV4.check(address)
    : family === 6 && globalV6.check(address, "ipv6") && !blockedV6.check(address, "ipv6");
}

export function modelBaseUrl(value: string | undefined, publicOnly = false) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.href.includes("?") || url.href.includes("#")) return null;
    if (url.protocol !== "https:" && (publicOnly || url.protocol !== "http:")) return null;
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (publicOnly && (host === "localhost" || host.endsWith(".localhost") || (isIP(host) && !isPublicAddress(host)))) return null;
    return url.href.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

// Validate the addresses returned to the socket, so a separate DNS lookup cannot change the destination.
export const publicModelDispatcher = new Agent({
  connect: {
    lookup: (hostname, options, callback) => {
      lookup(hostname, { ...options, all: true }, (error, addresses) => {
        const first = addresses?.[0];
        if (error || !first || addresses.some(({ address }) => !isPublicAddress(address))) {
          callback(error ?? new Error("The model endpoint must resolve to a public address."), "", 0);
        } else if (options.all) {
          callback(null, addresses);
        } else {
          callback(null, first.address, first.family);
        }
      });
    },
  },
});
