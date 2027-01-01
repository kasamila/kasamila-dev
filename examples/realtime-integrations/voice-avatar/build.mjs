import {build} from "esbuild";

await build({
  entryPoints:["livekit.js","pipecat.js","elevenlabs.js"],
  bundle:true, format:"esm", platform:"browser", target:"es2022",
  outdir:"dist", logLevel:"info", minify:true,
});
