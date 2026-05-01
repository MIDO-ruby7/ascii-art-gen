import { Hono } from "hono";
import type { CloudflareEnv } from "../../lib/providers/index";
import arts from "./arts";
import me from "./me";
import generations from "./generations";
import authRoute from "../auth";
import adminRoute from "../admin";

const v1 = new Hono<{ Bindings: CloudflareEnv }>();

v1.route("/arts", arts);
v1.route("/me", me);
v1.route("/generations", generations);
v1.route("/auth", authRoute);
v1.route("/admin", adminRoute);

export default v1;
