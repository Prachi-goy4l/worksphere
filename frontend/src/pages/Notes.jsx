import { useState, useEffect, useRef, useCallback } from "react";
import { navigate } from "../utils/router";
import Layout from "../components/Layout";
import PMS from "../utils/pms";

const API_URL = "http://localhost:3000";
const NOTES_URL = `${API_URL}/notes`;

const EMPTY_FORM = {
    id: "",
    title: "",
    project: "",
    category: "General",
    content: "",
    pinned: false
};

/* =====================================================
   HELPERS
   ===================================================== */

function normalize(value) {
    return String(value ?? "").trim().toLowerCase();
}

function getUserId(user) {
    return String(user?.id ?? user?.userId ?? "");
}

function getUserName(user) {
    return user?.name || user?.username || user?.email || "Unknown user";
}

function isManagerUser(user) {
    return ["manager", "admin", "administrator"].includes(normalize(user?.role));
}

function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleString([], {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

async function fetchJSON(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.headers || {})
        }
    });

    if (!response.ok) {
        throw new Error(`Request failed (${response.status}). Please try again.`);
    }

    if (response.status === 204) return null;

    const text = await response.text();
    return text ? JSON.parse(text) : null;
}

export default function Notes() {
    useEffect(() => {
        document.title = "Project Notes | WorkSphere";
    }, []);

    const urlProjectId = PMS.projectIdFromUrl();

    const [currentUser, setCurrentUser] = useState(null);
    const [currentProjectId, setCurrentProjectId] = useState(null);
    const [allProjects, setAllProjects] = useState([]);
    const [allNotes, setAllNotes] = useState([]);
    const [allMembers, setAllMembers] = useState([]);
    const [canLoadNotes, setCanLoadNotes] = useState(false);
    const [rendered, setRendered] = useState(false);
    const [message, setMessage] = useState(null); // { text, isError }

    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("newest");
    const [category, setCategory] = useState("");

    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState(null);
    const [saving, setSaving] = useState(false);
    const noteTitleRef = useRef(null);

    useEffect(() => {
        if (!modalOpen) return undefined;
        document.body.classList.add("modal-open");
        return () => document.body.classList.remove("modal-open");
    }, [modalOpen]);

    const showMessage = useCallback((text, isError = false) => {
        setMessage({ text, isError });
    }, []);

    const loadNotes = useCallback(async function loadNotes() {
        try {
            const result = await PMS.fetchCollection("notes");
            setAllNotes(Array.isArray(result) ? result : []);
            setRendered(true);
            setMessage(null);
        } catch (error) {
            showMessage("Unable to load notes. Check JSON Server and your notes collection.", true);
        }
    }, [showMessage]);

    /* =====================================================
       INITIALIZE
       ===================================================== */
    useEffect(() => {
        let cancelled = false;
        let removeListener = null;

        (async function initializeNotes() {
            try {
                const user = PMS.getUser();
                setCurrentUser(user);

                if (!user) {
                    showMessage("Your login session could not be identified. Please sign in again.", true);
                    return;
                }

                let projectId = urlProjectId;

                const [projects, members] = await Promise.all([
                    PMS.fetchCollection("projects"),
                    PMS.fetchCollection("teamMembers")
                ]);

                let projectsForUser = PMS.accessibleProjects(projects, user);

                if (projectId) {
                    projectsForUser = projectsForUser.filter(
                        (project) => String(project.id) === String(projectId)
                    );
                } else if (projectsForUser.length === 1) {
                    projectId = String(projectsForUser[0].id);
                }

                if (!projectsForUser.length) {
                    showMessage("No accessible project was found. Open Notes from a project workspace.", true);
                    return;
                }

                if (!projectId) {
                    projectId = String(projectsForUser[0].id);
                }

                if (cancelled) return;

                setAllProjects(projectsForUser);
                setAllMembers(members);
                setCurrentProjectId(String(projectId));
                setForm((current) => ({ ...current, project: String(projectId) }));
                setCanLoadNotes(true);

                document.addEventListener("workSphereNotesChanged", loadNotes);
                removeListener = () => document.removeEventListener("workSphereNotesChanged", loadNotes);

                await loadNotes();
            } catch (error) {
                console.error("Notes initialization error:", error);

                showMessage(
                    "Notes could not be initialized. Check your PMS session, layout.js, and JSON Server.",
                    true
                );
            }
        })();

        return () => {
            cancelled = true;
            if (removeListener) removeListener();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const closeModal = useCallback(function closeModal() {
        setModalOpen(false);
        setFormError(null);
    }, []);

    useEffect(() => {
        function onKeyDown(event) {
            if (event.key === "Escape" && modalOpen) {
                closeModal();
            }
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [modalOpen, closeModal]);

    useEffect(() => {
        if (modalOpen && noteTitleRef.current) {
            noteTitleRef.current.focus();
        }
    }, [modalOpen]);

    /* =====================================================
       DERIVED DATA
       ===================================================== */
    const manager = isManagerUser(currentUser);

    function getProjectName(projectId) {
        const project = allProjects.find((item) => String(item.id) === String(projectId));
        return project?.projectName || project?.name || "Project";
    }

    function canEditNote(note) {
        if (manager) return true;

        const userId = getUserId(currentUser);

        return Boolean(userId) && String(note.createdBy ?? note.createdById ?? "") === userId;
    }

    const projectNotes = allNotes.filter(
        (note) => String(note.projectId) === String(currentProjectId)
    );

    const categories = [
        ...new Set(projectNotes.map((note) => note.category || "General").filter(Boolean))
    ].sort();
    const activeCategory = categories.includes(category) ? category : "";

    let visibleNotes = projectNotes;
    const searchTerm = normalize(search);

    if (searchTerm) {
        visibleNotes = visibleNotes.filter((note) => [
            note.title,
            note.content,
            note.createdByName,
            note.category,
            getProjectName(note.projectId)
        ].some((value) => normalize(value).includes(searchTerm)));
    }

    if (activeCategory) {
        visibleNotes = visibleNotes.filter((note) => (note.category || "General") === activeCategory);
    }

    visibleNotes = [...visibleNotes];

    if (sort === "title") {
        visibleNotes.sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")));
    } else if (sort === "oldest") {
        visibleNotes.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else {
        // Pinned notes appear first, then newest notes.
        visibleNotes.sort((a, b) => {
            if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
                return Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
            }

            return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
        });
    }

    // Statistics
    const userId = getUserId(currentUser);
    const projectMembers = allMembers.filter((member) => {
        const projectIds = Array.isArray(member.projectIds)
            ? member.projectIds.map(String)
            : member.projectId != null
                ? [String(member.projectId)]
                : [];

        return projectIds.includes(String(currentProjectId));
    });
    const uniqueMembers = new Set(
        projectMembers.map((member) =>
            String(member.userId ?? member.id ?? member.email ?? member.name)
        )
    );
    const stats = rendered
        ? {
            total: projectNotes.length,
            pinned: projectNotes.filter((note) => note.isPinned === true).length,
            members: uniqueMembers.size,
            mine: projectNotes.filter((note) => String(note.createdBy ?? note.createdById ?? "") === userId).length
        }
        : { total: 0, pinned: 0, members: 0, mine: 0 };

    /* =====================================================
       MODAL / CRUD
       ===================================================== */
    function openModal(note = null) {
        if (!allProjects.length) {
            showMessage("You need access to a project before creating notes.", true);
            return;
        }

        setFormError(null);
        setSaving(false);

        if (note) {
            setForm({
                id: String(note.id),
                title: note.title || "",
                project: String(note.projectId),
                category: note.category || "General",
                content: note.content || "",
                pinned: Boolean(note.isPinned)
            });
        } else {
            setForm({ ...EMPTY_FORM, project: String(currentProjectId) });
        }

        setModalOpen(true);
    }

    function updateField(name, value) {
        setForm((current) => ({ ...current, [name]: value }));
    }

    async function saveNote(event) {
        event.preventDefault();

        const id = form.id;
        const title = form.title.trim();
        const content = form.content.trim();
        const projectId = form.project;
        const noteCategory = form.category;
        const isPinned = form.pinned;

        if (!title || !content || !projectId) {
            setFormError("Please complete all required fields.");
            return;
        }

        if (!allProjects.some((project) => String(project.id) === String(projectId))) {
            setFormError("You do not have access to this project.");
            return;
        }

        const existingNote = id
            ? allNotes.find((note) => String(note.id) === String(id))
            : null;

        if (id && (!existingNote || !canEditNote(existingNote))) {
            setFormError("You do not have permission to edit this note.");
            return;
        }

        const now = new Date().toISOString();

        const noteData = {
            projectId: String(projectId),
            projectName: getProjectName(projectId),
            title,
            content,
            category: noteCategory,
            isPinned,
            updatedAt: now
        };

        if (existingNote) {
            noteData.createdBy = existingNote.createdBy;
            noteData.createdByName = existingNote.createdByName;
            noteData.createdAt = existingNote.createdAt;
        } else {
            noteData.createdBy = getUserId(currentUser);
            noteData.createdByName = getUserName(currentUser);
            noteData.createdAt = now;
        }

        setSaving(true);

        try {
            const url = existingNote
                ? `${NOTES_URL}/${encodeURIComponent(id)}`
                : NOTES_URL;

            const savedNote = await fetchJSON(url, {
                method: existingNote ? "PUT" : "POST",
                body: JSON.stringify(existingNote ? { ...existingNote, ...noteData } : noteData)
            });

            if (existingNote) {
                setAllNotes((notes) => notes.map((note) =>
                    String(note.id) === String(id)
                        ? { ...existingNote, ...noteData, ...savedNote }
                        : note
                ));
            } else if (savedNote) {
                setAllNotes((notes) => [...notes, savedNote]);
            }

            closeModal();
            showMessage(existingNote
                ? "Note updated successfully."
                : "Note created and shared with your project.");

            document.dispatchEvent(new CustomEvent("workSphereNotesChanged"));
        } catch (error) {
            setFormError(
                `${error.message} Check that JSON Server is running and the notes collection exists.`
            );
        } finally {
            setSaving(false);
        }
    }

    async function togglePin(id) {
        const note = allNotes.find((item) => String(item.id) === String(id));

        if (!note || !canEditNote(note)) return;

        try {
            const updatedNote = {
                ...note,
                isPinned: !note.isPinned,
                updatedAt: new Date().toISOString()
            };

            const savedNote = await fetchJSON(`${NOTES_URL}/${encodeURIComponent(id)}`, {
                method: "PATCH",
                body: JSON.stringify({
                    isPinned: updatedNote.isPinned,
                    updatedAt: updatedNote.updatedAt
                })
            });

            setAllNotes((notes) => notes.map((item) =>
                String(item.id) === String(id) ? { ...updatedNote, ...savedNote } : item
            ));
            setMessage(null);
        } catch (error) {
            showMessage(`Could not update the note: ${error.message}`, true);
        }
    }

    async function deleteNote(id) {
        const note = allNotes.find((item) => String(item.id) === String(id));

        if (!note || !canEditNote(note)) return;

        const confirmed = window.confirm(
            `Delete "${note.title || "this note"}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        try {
            await fetchJSON(`${NOTES_URL}/${encodeURIComponent(id)}`, { method: "DELETE" });

            setAllNotes((notes) => notes.filter((item) => String(item.id) !== String(id)));
            showMessage("Note deleted successfully.");

            document.dispatchEvent(new CustomEvent("workSphereNotesChanged"));
        } catch (error) {
            showMessage(`Could not delete the note: ${error.message}`, true);
        }
    }

    // Any re-render of the notes list (search / sort / filter) clears the status message.
    function whenReady(callback) {
        return (event) => {
            if (!canLoadNotes) return;
            setMessage(null);
            callback(event);
        };
    }

    /* =====================================================
       RENDER
       ===================================================== */
    const initialized = canLoadNotes;
    const emptyVisible = rendered && visibleNotes.length === 0;
    const emptyTitle = projectNotes.length === 0
        ? "No notes yet"
        : visibleNotes.length === 0
            ? "No matching notes"
            : "No notes found";
    const emptyText = projectNotes.length === 0
        ? "Create the first note to share useful information with this project team."
        : "Try another search term or select a different category.";

    return (
        <Layout activePage="notes">
            <main className="notes-page">
                <section className="page-heading">
                    <div>
                        <h1>Project Notes</h1>
                        <p>Share ideas, document decisions, and keep project information organized.</p>
                    </div>

                    <button
                        type="button"
                        className="btn btn-primary"
                        id="addNoteBtn"
                        onClick={() => initialized && openModal()}
                    >
                        <i className="fa-solid fa-plus"></i>
                        Add Note
                    </button>
                </section>

                {/* Statistics */}
                <section className="stats-grid">
                    <article className="stat-card">
                        <span>Total Notes</span>
                        <h2 id="totalNotes">{stats.total}</h2>
                    </article>

                    <article className="stat-card">
                        <span>Pinned Notes</span>
                        <h2 id="pinnedNotes">{stats.pinned}</h2>
                    </article>

                    <article className="stat-card">
                        <span>Project Members</span>
                        <h2 id="projectMembers">{stats.members}</h2>
                    </article>

                    <article className="stat-card">
                        <span>My Notes</span>
                        <h2 id="myNotes">{stats.mine}</h2>
                    </article>
                </section>

                {/* Notes workspace */}
                <section className="notes-workspace">
                    <div className="notes-toolbar">
                        <div>
                            <h2>Shared Notes</h2>
                            <p>Notes available to members of this project.</p>
                        </div>

                        <div className="toolbar-controls">
                            <label className="search-box">
                                <i className="fa-solid fa-magnifying-glass"></i>
                                <input
                                    type="search"
                                    id="searchNotes"
                                    placeholder="Search notes..."
                                    aria-label="Search notes"
                                    value={search}
                                    onChange={whenReady((event) => setSearch(event.target.value))}
                                />
                            </label>

                            <select
                                id="sortNotes"
                                aria-label="Sort notes"
                                value={sort}
                                onChange={whenReady((event) => setSort(event.target.value))}
                            >
                                <option value="newest">Newest first</option>
                                <option value="oldest">Oldest first</option>
                                <option value="title">Title A–Z</option>
                            </select>
                        </div>
                    </div>

                    <div className="filter-row">
                        <label htmlFor="projectFilter">Project</label>
                        <select
                            id="projectFilter"
                            disabled={initialized}
                            value={initialized ? String(currentProjectId) : ""}
                            onChange={(event) => {
                                const selectedId = event.target.value;

                                if (!selectedId) return;

                                navigate(PMS.urlForPage("notes.html", selectedId));
                            }}
                        >
                            {initialized ? (
                                allProjects.map((project) => (
                                    <option key={project.id} value={String(project.id)}>
                                        {project.projectName || project.name || "Untitled"}
                                    </option>
                                ))
                            ) : (
                                <option value="">Loading projects...</option>
                            )}
                        </select>

                        <label htmlFor="tagFilter">Category</label>
                        <select
                            id="tagFilter"
                            value={activeCategory}
                            onChange={whenReady((event) => setCategory(event.target.value))}
                        >
                            <option value="">All categories</option>
                            {categories.map((item) => (
                                <option key={item} value={item}>{item}</option>
                            ))}
                        </select>
                    </div>

                    <div
                        id="notesMessage"
                        className={`notes-message${message && message.isError ? " error" : ""}`}
                        role="status"
                        hidden={!message}
                    >
                        {message ? message.text : ""}
                    </div>

                    <div id="notesGrid" className="notes-grid">
                        {rendered && visibleNotes.map((note) => {
                            const canEdit = canEditNote(note);

                            return (
                                <article className="note-card" key={note.id}>
                                    <div className="note-card-header">
                                        <div className="note-icon">
                                            <i className="fa-regular fa-note-sticky"></i>
                                        </div>

                                        <div className="note-heading">
                                            <h3>{note.title || "Untitled note"}</h3>
                                            <p className="note-project">{getProjectName(note.projectId)}</p>
                                        </div>

                                        {note.isPinned && (
                                            <span className="note-pin" title="Pinned note">
                                                <i className="fa-solid fa-thumbtack"></i>
                                            </span>
                                        )}
                                    </div>

                                    <p className="note-content">{note.content || ""}</p>

                                    <div className="note-meta">
                                        <span className="note-category">{note.category || "General"}</span>
                                        <span className="note-date">
                                            <i className="fa-regular fa-clock"></i>
                                            {" "}{formatDate(note.updatedAt || note.createdAt)}
                                        </span>
                                    </div>

                                    <div className="note-footer">
                                        <span className="note-author">
                                            <i className="fa-regular fa-user"></i>
                                            {" "}{note.createdByName || "Team member"}
                                        </span>

                                        <div className="note-actions">
                                            {canEdit && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="icon-btn pin-btn"
                                                        data-id={note.id}
                                                        title={note.isPinned ? "Unpin note" : "Pin note"}
                                                        aria-label={note.isPinned ? "Unpin note" : "Pin note"}
                                                        onClick={() => togglePin(note.id)}
                                                    >
                                                        <i className="fa-solid fa-thumbtack"></i>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="icon-btn edit-btn"
                                                        data-id={note.id}
                                                        title="Edit note"
                                                        aria-label="Edit note"
                                                        onClick={() => openModal(note)}
                                                    >
                                                        <i className="fa-solid fa-pen"></i>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="icon-btn delete-btn"
                                                        data-id={note.id}
                                                        title="Delete note"
                                                        aria-label="Delete note"
                                                        onClick={() => deleteNote(note.id)}
                                                    >
                                                        <i className="fa-regular fa-trash-can"></i>
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>

                    <div id="emptyState" className="empty-state" hidden={!emptyVisible}>
                        <div className="empty-icon">
                            <i className="fa-regular fa-note-sticky"></i>
                        </div>
                        <h3>{rendered ? emptyTitle : "No notes found"}</h3>
                        <p>
                            {rendered
                                ? emptyText
                                : "Create a note to share important information with your project team."}
                        </p>
                        <button
                            type="button"
                            className="btn btn-primary"
                            id="emptyAddNoteBtn"
                            onClick={() => initialized && openModal()}
                        >
                            <i className="fa-solid fa-plus"></i>
                            Create your first note
                        </button>
                    </div>
                </section>
            </main>

            {/* Add/Edit Note Modal */}
            <div
                className="modal-overlay"
                id="noteModal"
                hidden={!modalOpen}
                onClick={(event) => {
                    if (event.target === event.currentTarget) closeModal();
                }}
            >
                <section className="note-modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
                    <div className="modal-header">
                        <div>
                            <h2 id="modalTitle">{form.id ? "Edit Note" : "Create Note"}</h2>
                            <p>Share useful information with your project team.</p>
                        </div>

                        <button type="button" className="modal-close" id="closeNoteModal" aria-label="Close" onClick={closeModal}>
                            <i className="fa-solid fa-xmark"></i>
                        </button>
                    </div>

                    <form id="noteForm" onSubmit={saveNote}>
                        <input type="hidden" id="noteId" value={form.id} readOnly />

                        <div className="form-group">
                            <label htmlFor="noteTitle">Note title <span>*</span></label>
                            <input
                                type="text"
                                id="noteTitle"
                                maxLength={120}
                                placeholder="e.g. Homepage Design Decisions"
                                required
                                ref={noteTitleRef}
                                value={form.title}
                                onChange={(event) => updateField("title", event.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="noteProject">Project <span>*</span></label>
                            <select
                                id="noteProject"
                                required
                                value={form.project}
                                onChange={(event) => updateField("project", event.target.value)}
                            >
                                {initialized ? (
                                    allProjects.map((project) => (
                                        <option key={project.id} value={String(project.id)}>
                                            {project.projectName || project.name || "Untitled"}
                                        </option>
                                    ))
                                ) : (
                                    <option value="">Select a project</option>
                                )}
                            </select>
                            <small>Only projects you can access are available.</small>
                        </div>

                        <div className="form-group">
                            <label htmlFor="noteCategory">Category</label>
                            <select
                                id="noteCategory"
                                value={form.category}
                                onChange={(event) => updateField("category", event.target.value)}
                            >
                                <option value="General">General</option>
                                <option value="Meeting">Meeting</option>
                                <option value="Design">Design</option>
                                <option value="Development">Development</option>
                                <option value="Requirements">Requirements</option>
                                <option value="Decisions">Decisions</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label htmlFor="noteContent">Note content <span>*</span></label>
                            <textarea
                                id="noteContent"
                                rows="7"
                                maxLength={15000}
                                placeholder="Write project information, decisions, ideas, or updates..."
                                required
                                value={form.content}
                                onChange={(event) => updateField("content", event.target.value)}
                            ></textarea>
                        </div>

                        <label className="pin-option">
                            <input
                                type="checkbox"
                                id="notePinned"
                                checked={form.pinned}
                                onChange={(event) => updateField("pinned", event.target.checked)}
                            />
                            <span>
                                <i className="fa-solid fa-thumbtack"></i>
                                Pin this note
                            </span>
                        </label>

                        <div id="formError" className="form-error" role="alert" hidden={!formError}>
                            {formError || ""}
                        </div>

                        <div className="modal-actions">
                            <button type="button" className="btn btn-secondary" id="cancelNoteBtn" onClick={closeModal}>
                                Cancel
                            </button>
                            <button type="submit" className="btn btn-primary" id="saveNoteBtn" disabled={saving}>
                                {saving ? (
                                    <>
                                        <i className="fa-solid fa-spinner fa-spin"></i> Saving...
                                    </>
                                ) : (
                                    <>
                                        <i className="fa-solid fa-floppy-disk"></i>
                                        Save Note
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </Layout>
    );
}
