"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

const sections = [
  {
    id: "materials",
    title: "Materials",
    description: "Lecture notes, lab manuals, and reference documents.",
  },
  {
    id: "syllabus",
    title: "Syllabus",
    description: "Course outlines and term breakdowns.",
  },
  {
    id: "attendance",
    title: "Attendance",
    description: "Attendance sheets and policy updates.",
  },
  {
    id: "circulars",
    title: "Circulars",
    description: "Department notices and official circulars.",
  },
  {
    id: "events",
    title: "Events",
    description: "Seminars, workshops, and department events.",
  },
  {
    id: "achievements",
    title: "Achievements",
    description: "Highlights, awards, and publications.",
  },
];

const emptyForm = {
  section: sections[0].id,
  title: "",
  description: "",
  date: "",
  tag: "",
  link: "",
};

const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL || "";

function buildSafeFileName(name) {
  return name.trim().replace(/\s+/g, "-").replace(/[^a-zA-Z0-9_.-]/g, "");
}

export default function Home() {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [adminOpen, setAdminOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [authError, setAuthError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [toast, setToast] = useState("");
  const toastTimeout = useRef(null);

  const groupedItems = useMemo(() => {
    return sections.reduce((acc, section) => {
      acc[section.id] = items.filter((item) => item.section === section.id);
      return acc;
    }, {});
  }, [items]);

  const isAdmin = Boolean(!authLoading && user?.email && user.email === adminEmail);

  useEffect(() => {
    let isMounted = true;

    supabase.auth.getUser().then(({ data }) => {
      if (isMounted) {
        setUser(data?.user ?? null);
        setAuthLoading(false);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) {
        setUser(session?.user ?? null);
        setAuthLoading(false);
      }
    });

    return () => {
      isMounted = false;
      subscription?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    loadItems();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeout.current) {
        clearTimeout(toastTimeout.current);
      }
    };
  }, []);

  async function loadItems() {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("items")
      .select("*")
      .order("date", { ascending: false });
    if (!error) {
      setItems(data || []);
    } else {
      setItems([]);
    }
    setIsLoading(false);
  }

  function openAdmin() {
    if (authLoading) {
      return;
    }
    if (!isAdmin) {
      setLoginOpen(true);
      return;
    }
    setAdminOpen(true);
  }

  function closeAdmin() {
    setAdminOpen(false);
    resetForm();
  }

  function resetForm() {
    setForm(emptyForm);
    setFile(null);
    setEditingId("");
    setUploadError("");
  }

  function showToast(message) {
    setToast(message);
    if (toastTimeout.current) {
      clearTimeout(toastTimeout.current);
    }
    toastTimeout.current = setTimeout(() => {
      setToast("");
    }, 2400);
  }

  async function handleLogin(event) {
    event.preventDefault();
    setAuthError("");
    const email = event.target.email.value.trim();
    const password = event.target.password.value;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError("Invalid credentials.");
      return;
    }
    setLoginOpen(false);
    event.target.reset();
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setAdminOpen(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setUploadError("");

    try {
      let uploadLink = form.link.trim();
      let fileName = "";

      if (file) {
        const safeName = buildSafeFileName(file.name);
        const filePath = `docs/${Date.now()}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("docs")
          .upload(filePath, file, { upsert: true });

        if (uploadError) {
          setUploadError(uploadError.message || "Upload failed.");
          setSaving(false);
          return;
        }

        const { data: publicData } = supabase.storage.from("docs").getPublicUrl(filePath);
        uploadLink = publicData?.publicUrl || uploadLink;
        fileName = file.name;
      }

      const payload = {
        section: form.section,
        title: form.title.trim(),
        description: form.description.trim(),
        date: form.date,
        tag: form.tag.trim() || "Update",
        link: uploadLink,
        fileName,
      };

      if (editingId) {
        const { data, error } = await supabase
          .from("items")
          .update(payload)
          .eq("id", editingId)
          .select()
          .single();
        if (error) throw error;
        setItems((prev) =>
          prev.map((item) => (item.id === editingId ? { ...item, ...data } : item))
        );
        showToast("Update saved.");
      } else {
        const { data, error } = await supabase
          .from("items")
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        if (data) {
          setItems((prev) => [data, ...prev]);
        }
        showToast("Upload successful.");
      }

      resetForm();
      setAdminOpen(false);
    } catch (error) {
      setUploadError(error?.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(itemId) {
    if (!isAdmin) return;
    await supabase.from("items").delete().eq("id", itemId);
    await loadItems();
  }

  function startEdit(item) {
    setForm({
      section: item.section,
      title: item.title || "",
      description: item.description || "",
      date: item.date || "",
      tag: item.tag || "",
      link: item.link || "",
    });
    setEditingId(item.id);
    setAdminOpen(true);
  }

  return (
    <>
      <div className="bg-orbit"></div>
      <header className="site-header">
        <div className="brand">
          <span className="brand-mark">SVGM</span>
          <div>
            <p className="brand-title">SVGM Physics Department Hub</p>
            <p className="brand-subtitle">
              Materials, updates, and achievements in one place.
            </p>
          </div>
        </div>
        <nav className="site-nav">
          {sections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.title}
            </a>
          ))}
          {authLoading ? (
            <button className="ghost" type="button" disabled>
              Checking access...
            </button>
          ) : isAdmin ? (
            <>
              <button className="ghost" onClick={openAdmin} type="button">
                Upload
              </button>
              <button className="ghost" onClick={handleLogout} type="button">
                Log out
              </button>
            </>
          ) : (
            <button className="ghost" onClick={() => setLoginOpen(true)} type="button">
              Admin Login
            </button>
          )}
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-text">
            <p className="eyebrow">Department of Physics</p>
            <h1>One portal for every academic touchpoint.</h1>
            <p className="lead">
              Keep materials, syllabi, and announcements aligned. Students can view and
              download documents anytime.
            </p>
            <div className="hero-actions">
              <a className="primary" href="#materials">
                Browse materials
              </a>
              <button
                className="secondary"
                onClick={openAdmin}
                type="button"
                disabled={authLoading}
              >
                Open admin panel
              </button>
            </div>
            <p className="note">
              Admin changes are protected and instantly available to everyone.
            </p>
          </div>
          <div className="hero-card">
            <p className="card-title">Quick stats</p>
            <div className="stats">
              {sections.map((section) => (
                <div className="stat" key={section.id}>
                  <span>{section.title.toUpperCase()}</span>
                  <strong>{groupedItems[section.id]?.length || 0}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="content-grid">
          {sections.map((section) => (
            <div className="section-block" id={section.id} key={section.id}>
              <div className="section-head">
                <h2>{section.title}</h2>
                <p>{section.description}</p>
              </div>
              <div className="cards" data-section={section.id}>
                {isLoading ? (
                  <div className="empty">Loading updates...</div>
                ) : groupedItems[section.id]?.length ? (
                  groupedItems[section.id].map((item) => (
                    <article className="card" key={item.id}>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                      <div className="card-meta">
                        <strong>{item.date || ""}</strong>
                        <span>{item.tag || "Update"}</span>
                      </div>
                      {item.link ? (
                        <a href={item.link} target="_blank" rel="noopener noreferrer">
                          Download
                        </a>
                      ) : null}
                      {isAdmin ? (
                        <div className="card-actions">
                          <button
                            className="ghost"
                            type="button"
                            onClick={() => startEdit(item)}
                          >
                            Edit
                          </button>
                          <button
                            className="ghost"
                            type="button"
                            onClick={() => handleDelete(item.id)}
                          >
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </article>
                  ))
                ) : (
                  <div className="empty">No updates yet. Check back soon.</div>
                )}
              </div>
            </div>
          ))}
        </section>
      </main>

      <section className={`admin-panel ${adminOpen ? "active" : ""}`} aria-hidden={!adminOpen}>
        <div className="admin-card">
          <div className="admin-head">
            <div>
              <p className="eyebrow">Admin only</p>
              <h3>Upload update</h3>
              <p className="muted">Saved securely and visible to everyone.</p>
            </div>
            <button className="icon" onClick={closeAdmin} type="button">
              X
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <label>
              Section
              <select
                name="section"
                value={form.section}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, section: event.target.value }))
                }
                required
              >
                {sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Title
              <input
                name="title"
                required
                value={form.title}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, title: event.target.value }))
                }
                placeholder="e.g., Quantum Mechanics Unit 3 Notes"
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                rows="3"
                required
                value={form.description}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, description: event.target.value }))
                }
                placeholder="Short summary"
              ></textarea>
            </label>
            <div className="inline">
              <label>
                Date
                <input
                  name="date"
                  type="date"
                  required
                  value={form.date}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, date: event.target.value }))
                  }
                />
              </label>
              <label>
                Tag
                <input
                  name="tag"
                  value={form.tag}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, tag: event.target.value }))
                  }
                  placeholder="PDF, Notice, Seminar"
                />
              </label>
            </div>
            <label>
              Document link
              <input
                name="link"
                value={form.link}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, link: event.target.value }))
                }
                placeholder="https://..."
              />
            </label>
            <label>
              Or attach file
              <input
                name="file"
                type="file"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
              />
            </label>
            {uploadError ? <p className="error">{uploadError}</p> : null}
            <button className="primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update entry" : "Add entry"}
            </button>
            {editingId ? (
              <button className="ghost" type="button" onClick={resetForm}>
                Cancel edit
              </button>
            ) : null}
          </form>

          <div className="admin-actions">
            <button className="secondary" type="button" onClick={loadItems}>
              Refresh data
            </button>
          </div>
        </div>
      </section>

      <div className={`modal ${loginOpen ? "active" : ""}`} aria-hidden={!loginOpen}>
        <div className="modal-card">
          <div>
            <p className="eyebrow">Admin access</p>
            <h3>Enter admin credentials</h3>
            <p className="muted">Use the Supabase admin account email and password.</p>
          </div>
          <form onSubmit={handleLogin}>
            <label>
              Email
              <input type="email" name="email" required />
            </label>
            <label>
              Password
              <input type="password" name="password" required />
            </label>
            {authError ? <p className="error">{authError}</p> : null}
            <button className="primary" type="submit">
              Unlock admin
            </button>
          </form>
          <button className="ghost" onClick={() => setLoginOpen(false)} type="button">
            Cancel
          </button>
        </div>
      </div>

      <footer className="site-footer">
        <p>SVGM Physics Department Hub - Built for transparent academic updates.</p>
      </footer>

      {toast ? <div className="toast">{toast}</div> : null}
    </>
  );
}
