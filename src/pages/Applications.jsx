import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "../styles/applications.css";

import { supabase } from "../lib/supabaseClient";

import ApplicationTable from "../applications/ApplicationTable";
import ApplicationModal from "../applications/ApplicationModal";
import ImportApplications from "../applications/ImportApplications";

export default function Applications() {
  const [searchParams] = useSearchParams();
  return <ApplicationList key={searchParams.toString()} searchParams={searchParams}/>;
}

function ApplicationList({searchParams}) {
  const [search,setSearch] = useState("");
  const [applications,setApplications] = useState([]);
  const importing = searchParams.get("importJob")==="true";
  const [isModalOpen,setIsModalOpen] = useState(importing);
  const [isImportOpen,setIsImportOpen] = useState(false);
  const [editingApplication,setEditingApplication] = useState(()=>importing ? {
      isImport: true,
      company: searchParams.get("company") || "",
      role: searchParams.get("role") || "",
      location: searchParams.get("location") || "",
      job_url: searchParams.get("jobUrl") || "",
      status: "Applied",
      dateApplied:
        searchParams.get("dateApplied") ||
        new Date().toISOString().split("T")[0],
      priority: "Medium",
      notes: "",
  } : null);
  useEffect(() => { fetchApplications(); }, []);

async function handleDeleteApplication(id) {
  const confirmDelete = window.confirm("Delete this application?");

  if (!confirmDelete) return;

  const {data:{user}} = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase
    .from("applications")
    .delete()
    .eq("user_id",user.id)
    .eq("id", id);

  if (error) {
    console.error(error.message);
    return;
  }

  fetchApplications();
}

  async function fetchApplications() {
    const {data:{user}} = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase
      .from("applications")
      .select("*").eq("user_id",user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error.message);
      return;
    }

    setApplications(data || []);
  }

  async function handleSaveApplication(application) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    if (editingApplication && !editingApplication.isImport) {
      const { error } = await supabase
        .from("applications")
        .update({
          company: application.company,
          role: application.role,
          status: application.status,
          date_applied: application.dateApplied,
          location: application.location,
          priority: application.priority,
          notes: application.notes,
          job_url: application.job_url,
          updated_at: new Date(),
        })
        .eq("id", editingApplication.id).eq("user_id",user.id);

      if (error) {
        console.error(error.message);
        return;
      }
    } else {
      const { error } = await supabase.from("applications").insert({
        user_id: user.id,
        company: application.company,
        role: application.role,
        status: application.status,
        date_applied: application.dateApplied,
        location: application.location,
        priority: application.priority,
        notes: application.notes,
        job_url: application.job_url,
      });

      if (error) {
        console.error(error.message);
        return;
      }
    }

    setEditingApplication(null);
    setIsModalOpen(false);
    fetchApplications();
  }

  const filtered = applications.filter(app =>
    `${app.company} ${app.role} ${app.status}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <>
      <div className="page-header">
        <h1>Applications</h1>
        <p>Track every application in one place.</p>
      </div>

      <div className="toolbar">
        <input
          placeholder="Search..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

<button
  type="button"
  onClick={() => setIsImportOpen(true)}
>
  Import spreadsheet
</button>
        <button
          onClick={() => {
            setEditingApplication(null);
            setIsModalOpen(true);
          }}
        >
          Add Application
        </button>
      </div>

      <ApplicationTable
        applications={filtered}
        onEdit={app => {
          setEditingApplication(app);
          setIsModalOpen(true);
        }}
        onDelete={handleDeleteApplication}
      />

      {isModalOpen && (
        <ApplicationModal
          application={editingApplication}
          onClose={() => {
            setEditingApplication(null);
            setIsModalOpen(false);
          }}
          onSave={handleSaveApplication}
        />
      )}

      {isImportOpen && (
  <ImportApplications
    applications={applications}
    onClose={() => setIsImportOpen(false)}
    onImported={fetchApplications}
  />
)} 
    </>
  );
}