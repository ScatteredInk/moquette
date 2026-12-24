// A previous version for the CLI's changes --since: moquette 0.3.0 (the moquette-0.3 alias), given the look as it takes it
import { createGenerator as previous } from "moquette-0.3";
import { formerLook } from "../look-roles.js";

export const createGenerator = (look) => previous(formerLook(look));
