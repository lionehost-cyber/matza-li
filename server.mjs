import { createServer } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import site from "./dist/server/index.js";

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const publicUrl = process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL) : null;
if (publicUrl && (!["http:", "https:"].includes(publicUrl.protocol) || publicUrl.pathname !== "/" ||
    publicUrl.search || publicUrl.hash || publicUrl.username || publicUrl.password)) {
  throw new Error("PUBLIC_URL must be the site origin, for example https://find.example.com.");
}

const bodyLimit = 32 * 1024;
const env = { SEARCHAPI_KEY: process.env.SEARCHAPI_KEY };

function writeError(response, status, error) {
  response.writeHead(status, {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store"});
  response.end(JSON.stringify({error}));
}

function readBody(request) {
  return new Promise((resolve,reject) => {
    const buffers = [];
    let bytes = 0;
    request.on("data", chunk => {
      bytes += chunk.length;
      if (bytes > bodyLimit) {
        buffers.length = 0;
        reject(Object.assign(new Error("Request body too large"), {status: 413}));
      } else {
        buffers.push(chunk);
      }
    });
    request.once("end", () => resolve(Buffer.concat(buffers)));
    request.once("error", reject);
  });
}

const server = createServer({requestTimeout: 20000}, async (incoming,outgoing) => {
  if (!incoming.url?.startsWith("/") || incoming.url.startsWith("//") || incoming.url.includes("\\")) {
    writeError(outgoing,400,"invalid_path");
    return;
  }
  const origin = publicUrl ?? new URL(`http://${host.includes(":") ? `[${host}]` : host}:${port}`);
  let body;
  try {
    if (incoming.method !== "GET" && incoming.method !== "HEAD") body = await readBody(incoming);
  } catch (error) {
    if (!outgoing.destroyed) writeError(outgoing,error.status ?? 400,"request_body");
    return;
  }
  try {
    const headers = new Headers();
    for (const name of ["content-type","content-length","origin"]) {
      if (typeof incoming.headers[name] === "string") headers.set(name,incoming.headers[name]);
    }
    const request = new Request(new URL(incoming.url,origin), {method:incoming.method,headers,body});
    const result = await site.fetch(request,env);
    outgoing.writeHead(result.status,Object.fromEntries(result.headers));
    if (incoming.method === "HEAD" || !result.body) outgoing.end();
    else await pipeline(Readable.fromWeb(result.body),outgoing);
  } catch {
    if (!outgoing.headersSent) writeError(outgoing,500,"server");
    else outgoing.destroy();
  }
});

server.listen(port,host,() => {
  const listenAddress = host.includes(":") ? `[${host}]` : host;
  console.log(`Matza Li is running at http://${listenAddress}:${port}`);
});
