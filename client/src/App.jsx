import { useEffect, useState } from "react";
import axios from "axios";

const API_URL = "http://localhost:4000/api";

function App() {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPoll, setSelectedPoll] = useState(null);
  const [error, setError] = useState("");

  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);

  const fetchPolls = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/polls`);
      setPolls(res.data);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setError("Failed to load polls");
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPolls();
  }, []);

  const handleAddOptionField = () => {
    setOptions([...options, ""]);
  };

  const handleOptionChange = (index, value) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedOptions = options.map((o) => o.trim()).filter((o) => o !== "");

    if (!question.trim()) {
      setError("Question is required.");
      return;
    }

    if (trimmedOptions.length < 2) {
      setError("Please provide at least 2 non-empty options.");
      return;
    }

    try {
      const res = await axios.post(`${API_URL}/polls`, {
        question: question.trim(),
        options: trimmedOptions,
      });

      setQuestion("");
      setOptions(["", ""]);
      setPolls((prev) => [res.data, ...prev]);
    } catch (err) {
      console.error(err);
      setError("Failed to create poll");
    }
  };

  const handleSelectPoll = async (poll) => {
    setError("");
    try {
      const res = await axios.get(`${API_URL}/polls/${poll.id}`);
      setSelectedPoll(res.data);
    } catch (err) {
      console.error(err);
      setError("Failed to load poll details");
    }
  };

  const handleVote = async (pollId, optionId) => {
    setError("");
    try {
      const res = await axios.post(`${API_URL}/polls/${pollId}/vote`, {
        optionId,
      });

      setSelectedPoll(res.data);
      setPolls((prev) => prev.map((p) => (p.id === pollId ? res.data : p)));
    } catch (err) {
      console.error(err);
      setError("Failed to submit vote");
    }
  };

  return (
    <div
      style={{
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        padding: "20px",
        maxWidth: "900px",
        margin: "0 auto",
      }}
    >
      <h1 style={{ textAlign: "center" }}>MySocietyElection</h1>

      {error && (
        <div
          style={{
            background: "#ffe5e5",
            color: "#b00000",
            padding: "10px",
            borderRadius: "6px",
            marginBottom: "16px",
          }}
        >
          {error}
        </div>
      )}

      {/* Create Poll */}
      <section
        style={{
          border: "1px solid #ddd",
          borderRadius: "8px",
          padding: "16px",
          marginBottom: "24px",
        }}
      >
        <h2>Create a new poll</h2>
        <form onSubmit={handleCreatePoll}>
          <div style={{ marginBottom: "12px" }}>
            <label>
              Question:
              <br />
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px",
                  marginTop: "4px",
                  borderRadius: "4px",
                  border: "1px solid #ccc",
                }}
                placeholder="Which candidate do you prefer?"
              />
            </label>
          </div>

          <div>
            <p>Options:</p>
            {options.map((opt, idx) => (
              <div key={idx} style={{ marginBottom: "8px" }}>
                <input
                  type="text"
                  value={opt}
                  onChange={(e) =>
                    handleOptionChange(idx, e.target.value)
                  }
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "4px",
                    border: "1px solid #ccc",
                  }}
                  placeholder={`Option ${idx + 1}`}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAddOptionField}
            style={{
              padding: "6px 10px",
              borderRadius: "4px",
              border: "1px solid #999",
              marginRight: "8px",
              marginTop: "6px",
              cursor: "pointer",
              background: "#f5f5f5",
            }}
          >
            + Add option
          </button>

          <button
            type="submit"
            style={{
              padding: "8px 14px",
              borderRadius: "4px",
              border: "none",
              marginTop: "6px",
              cursor: "pointer",
              background: "#2563eb",
              color: "white",
              fontWeight: "bold",
            }}
          >
            Create Poll
          </button>
        </form>
      </section>

      {/* Poll List + Details */}
      <section style={{ display: "flex", gap: "20px" }}>
        {/* Poll list */}
        <div style={{ flex: 1 }}>
          <h2>All polls</h2>
          {loading ? (
            <p>Loading polls...</p>
          ) : polls.length === 0 ? (
            <p>No polls yet. Create one above!</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0 }}>
              {polls.map((poll) => (
                <li
                  key={poll.id}
                  style={{
                    border: "1px solid #ddd",
                    borderRadius: "6px",
                    padding: "10px",
                    marginBottom: "8px",
                    cursor: "pointer",
                    background:
                      selectedPoll && selectedPoll.id === poll.id
                        ? "#eef2ff"
                        : "#fff",
                  }}
                  onClick={() => handleSelectPoll(poll)}
                >
                  <div style={{ fontWeight: "bold" }}>
                    {poll.question}
                  </div>
                  <div style={{ fontSize: "12px", color: "#555" }}>
                    Poll ID: {poll.id}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Selected poll */}
        <div style={{ flex: 1 }}>
          <h2>Poll details</h2>
          {!selectedPoll ? (
            <p>Select a poll from the left to view and vote.</p>
          ) : (
            <div
              style={{
                border: "1px solid #ddd",
                borderRadius: "8px",
                padding: "12px",
              }}
            >
              <h3>{selectedPoll.question}</h3>
              <ul style={{ listStyle: "none", padding: 0 }}>
                {selectedPoll.options.map((opt) => (
                  <li
                    key={opt.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "6px 0",
                    }}
                  >
                    <span>
                      {opt.text}{" "}
                      <span
                        style={{
                          fontSize: "12px",
                          color: "#555",
                        }}
                      >
                        ({opt.votes} votes)
                      </span>
                    </span>
                    <button
                      onClick={() =>
                        handleVote(selectedPoll.id, opt.id)
                      }
                      style={{
                        padding: "4px 10px",
                        borderRadius: "4px",
                        border: "none",
                        cursor: "pointer",
                        background: "#16a34a",
                        color: "white",
                      }}
                    >
                      Vote
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default App;
