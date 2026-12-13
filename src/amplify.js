import { Amplify } from "aws-amplify";

// amplify_outputs.json entsteht erst beim Deployment des Backends (oder lokal mit
// `npx ampx sandbox`). Über import.meta.glob baut die Seite auch ohne die Datei.
const outputs = Object.values(
  import.meta.glob("../amplify_outputs.json", { eager: true, import: "default" })
)[0];

export const backendReady = Boolean(outputs);

if (outputs) Amplify.configure(outputs);
