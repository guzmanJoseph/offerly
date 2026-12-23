import {createClient} from "npm:@supabase/supabase-js@2.110.0";
import {makeHandler} from "./handler.ts";

Deno.serve(makeHandler(createClient,key=>Deno.env.get(key)||""));
