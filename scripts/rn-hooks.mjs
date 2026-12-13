const shim = new URL("./rn-shim.mjs", import.meta.url).href;
const imageShim = new URL("./expo-image-shim.mjs", import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "react-native") {
    return { url: shim, shortCircuit: true };
  }
  if (specifier === "expo-image") {
    return { url: imageShim, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
