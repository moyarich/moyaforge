import { RegistryRouteView, type RegistryRouteViewProps } from "./RegistryRouteView.js";
import type { ContentRoute } from "./createContentRouting.js";

/** Host-supplied routes, lazy page loaders and rendering overrides. */
export type RegistryRoutesProps<Page extends ContentRoute = ContentRoute> = RegistryRouteViewProps<Page>;

/** Render documentation routes without depending on a particular content compiler. */
export function RegistryRoutes<Page extends ContentRoute>(props: RegistryRoutesProps<Page>) {
  return <RegistryRouteView {...props} />;
}
