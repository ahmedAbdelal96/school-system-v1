// SVG files are loaded through @svgr/webpack (see next.config.ts), so the
// default export is a React component, not a URL string. Declaring it as a
// string made `typecheck` fail on a fresh clone (className prop errors)
// until a build generated next-env.d.ts and masked the conflict.
declare module "*.svg" {
  import * as React from "react";
  const Component: React.FunctionComponent<
    React.SVGProps<SVGSVGElement> & { title?: string }
  >;
  export default Component;
}
