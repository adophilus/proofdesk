import { HttpApiGroup } from "@effect/platform";
import { HealthEndpoint } from "./endpoints";

export const SystemApi = HttpApiGroup.make("System").add(HealthEndpoint);
