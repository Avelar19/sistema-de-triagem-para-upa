import runMenu from "./menu.js";

runMenu().catch((error: unknown) => {
  console.error("Não foi possível iniciar o sistema:", error);
  process.exitCode = 1;
});
