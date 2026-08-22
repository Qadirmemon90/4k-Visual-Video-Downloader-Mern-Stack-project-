import express from "express";

const app = express();

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "4K Visual API is running"
  });
});

// your other routes here

export default app;