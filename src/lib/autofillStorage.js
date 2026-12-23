
import { supabase } from "./supabaseClient";

async function getAuthenticatedUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;

  if (!data.user) {
    throw new Error("Please sign in to save your profile.");
  }

  return data.user;
}

export async function loadAutofillProfile() {
  const user = await getAuthenticatedUser();

  const { data, error } = await supabase
    .from("autofill_profiles")
    .select("profile_data, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;

  return data;
}

export async function clearResumeProfileData() {
  const user = await getAuthenticatedUser();

  // Read the latest saved profile so application answers
  // and other settings are preserved.
  const { data: record, error: readError } = await supabase
    .from("autofill_profiles")
    .select("profile_data, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError) throw readError;

  const existing = record?.profile_data || {};

  // Clear fields that may have come from the resume.
  // Keep application questions and preferences intact.
  const updated = {
    ...existing,
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    website: "",
    education: [],
    experience: [],
    skills: "",
    projects: [],
  };

  const result = await profileWriter(user.id, record)(updated);
  return {...result, profile_data:updated};
}

// Serialize per-editor writes and reject stale versions instead of overwriting another tab.
export function profileWriter(owner,initial) {
  let version=initial?.updated_at;
  let exists=!!initial;
  let queue=Promise.resolve();
  return profile=>{
    const save=async()=>{
      const user=await getAuthenticatedUser();
      if(user.id!==owner) throw new Error("Account changed. Reload to continue.");
      const payload={profile_data:profile,updated_at:new Date().toISOString()};
      const table=supabase.from("autofill_profiles");
      let request;
      if(exists){
        request=table.update(payload).eq("user_id",owner);
        request=version ? request.eq("updated_at",version) : request.is("updated_at",null);
      } else request=table.insert({user_id:owner,...payload});
      const {data,error}=await request.select("updated_at").single();
      if(error || !data) throw new Error("Could not save. Check your connection or reload if another tab changed this profile.");
      exists=true;
      version=data.updated_at;
      return data;
    };
    queue=queue.then(save,save);
    return queue;
  };
}
