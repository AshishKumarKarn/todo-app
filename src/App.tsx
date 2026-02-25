import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// --------- Utils ----------
const todayISO = () => new Date().toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) =>
  Math.floor((new Date(a).getTime() - new Date(b).getTime()) / (1000 * 60 * 60 * 24));
const uid = () => Math.random().toString(36).slice(2, 9);

// --------- Mock API (replace with real backend later) ----------
async function apiLoad(): Promise<{ users: User[] }> {
  const raw = localStorage.getItem("todo-by-user-data");
  if (!raw) return { users: [] };
  return JSON.parse(raw);
}

async function apiSave(payload: { users: User[] }) {
  localStorage.setItem("todo-by-user-data", JSON.stringify(payload));
  return { ok: true };
}

// --------- Types ----------
type Task = {
  id: string;
  text: string;
  done: boolean;
  date: string; // YYYY-MM-DD
};

type User = {
  id: string;
  name: string;
  tasks: Task[];
};

// --------- App ----------
export default function App() {
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [users, setUsers] = useState<User[]>([]);
  const [newUserName, setNewUserName] = useState("");
  const [saving, setSaving] = useState(false);

  // Load from storage/backend
  useEffect(() => {
    (async () => {
      const data = await apiLoad();
      setUsers(data.users || []);
    })();
  }, []);

  // One-time daily migration: move undone tasks from last 10 days to today
  useEffect(() => {
    const key = `migrated-${selectedDate}`;
    if (localStorage.getItem(key)) return;

    setUsers((prev) =>
      prev.map((u) => ({
        ...u,
        tasks: u.tasks.map((t) => {
          if (!t.done) {
            const diff = daysBetween(selectedDate, t.date);
            if (diff >= 1 && diff <= 10) {
              return { ...t, date: selectedDate };
            }
          }
          return t;
        }),
      }))
    );

    localStorage.setItem(key, "1");
  }, [selectedDate]);

  const usersForDate = useMemo(() => {
    return users.map((u) => ({
      ...u,
      tasks: u.tasks.filter((t) => t.date === selectedDate),
    }));
  }, [users, selectedDate]);

  // --------- Actions ----------
  const addUser = () => {
    if (!newUserName.trim()) return;
    setUsers((u) => [...u, { id: uid(), name: newUserName.trim(), tasks: [] }]);
    setNewUserName("");
  };

  const removeUser = (userId: string) => {
    setUsers((u) => u.filter((x) => x.id !== userId));
  };

  const addTask = (userId: string, text: string) => {
    if (!text.trim()) return;
    setUsers((u) =>
      u.map((user) =>
        user.id === userId
          ? {
              ...user,
              tasks: [
                ...user.tasks,
                { id: uid(), text: text.trim(), done: false, date: selectedDate },
              ],
            }
          : user
      )
    );
  };

  const toggleTask = (userId: string, taskId: string) => {
    setUsers((u) =>
      u.map((user) =>
        user.id === userId
          ? {
              ...user,
              tasks: user.tasks.map((t) =>
                t.id === taskId ? { ...t, done: !t.done } : t
              ),
            }
          : user
      )
    );
  };

  const removeTask = (userId: string, taskId: string) => {
    setUsers((u) =>
      u.map((user) =>
        user.id === userId
          ? { ...user, tasks: user.tasks.filter((t) => t.id !== taskId) }
          : user
      )
    );
  };

  const submit = async () => {
    setSaving(true);
    await apiSave({ users });
    setSaving(false);
    alert("Saved successfully");
  };

  // --------- UI ----------
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold">Date:</span>
            <input
              type="date"
              className="border rounded-xl px-3 py-2"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              className="border rounded-xl px-3 py-2 w-full"
              placeholder="Add new user"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
            />
            <button
              onClick={addUser}
              className="bg-blue-600 text-white px-4 py-2 rounded-xl hover:bg-blue-700"
            >
              + Add User
            </button>
          </div>
        </div>

        {/* Users */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <AnimatePresence>
            {usersForDate.map((user) => (
              <motion.div
                key={user.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-2xl shadow p-4"
              >
                <UserCard
                  user={user}
                  onRemoveUser={() => removeUser(user.id)}
                  onAddTask={(text) => addTask(user.id, text)}
                  onToggleTask={(taskId) => toggleTask(user.id, taskId)}
                  onRemoveTask={(taskId) => removeTask(user.id, taskId)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Submit */}
        <div className="flex justify-end">
          <button
            onClick={submit}
            disabled={saving}
            className="bg-green-600 text-white px-6 py-2 rounded-xl hover:bg-green-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Submit"}
          </button>
        </div>
      </div>
    </div>
  );
}

// --------- User Card ----------
function UserCard({
  user,
  onRemoveUser,
  onAddTask,
  onToggleTask,
  onRemoveTask,
}: {
  user: User;
  onRemoveUser: () => void;
  onAddTask: (text: string) => void;
  onToggleTask: (taskId: string) => void;
  onRemoveTask: (taskId: string) => void;
}) {
  const [text, setText] = useState("");

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{user.name}</h2>
        <button
          onClick={onRemoveUser}
          className="text-red-600 hover:text-red-800"
          title="Remove user"
        >
          ✕
        </button>
      </div>

      <div className="flex gap-2">
        <input
          className="border rounded-xl px-3 py-2 flex-1"
          placeholder="Add task"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          onClick={() => {
            onAddTask(text);
            setText("");
          }}
          className="bg-slate-800 text-white px-3 py-2 rounded-xl hover:bg-slate-900"
        >
          +
        </button>
      </div>

      <ul className="space-y-2">
        <AnimatePresence>
          {user.tasks.map((t) => (
            <motion.li
              key={t.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="flex items-center justify-between gap-2"
            >
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() => onToggleTask(t.id)}
                />
                <span className={t.done ? "line-through text-slate-400" : ""}>
                  {t.text}
                </span>
              </label>
              <button
                onClick={() => onRemoveTask(t.id)}
                className="text-red-600 hover:text-red-800"
                title="Delete task"
              >
                🗑️
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}