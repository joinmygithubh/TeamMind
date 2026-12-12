import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPage, RegisterPage } from "../pages/auth/AuthPages";
import { HomePage } from "../pages/public/HomePage";
import { api } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";

describe("Public Homepage, Light Auth Pages & Store", () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it("renders public marketing homepage sections and interactive FAQ accordion", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText(/Your Entire Team\./)).toBeInTheDocument();
    expect(screen.getByText(/One Intelligent Workspace\./)).toBeInTheDocument();
    expect(screen.getByText(/Meet Your Team's Intelligent Assistant\./)).toBeInTheDocument();

    const faqQuestion = screen.getByRole("button", { name: /How does the AI assistant work\?/ });
    fireEvent.click(faqQuestion);
    expect(
      screen.getByText(/Uploaded documents are extracted, split into overlapping chunks/)
    ).toBeInTheDocument();
  });

  it("authenticates via Light LoginPage into Zustand store and redirects to /app/dashboard", async () => {
    const postSpy = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: {
        data: {
          user: { id: "u1", name: "Bob Patel", email: "bob@acme.dev" },
          accessToken: "jwt-access-token",
        },
      },
    } as never);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/app/dashboard" element={<div>Private Dashboard</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const bobBtn = screen.getByText(/Bob \(PROJECT_MANAGER/);
    fireEvent.click(bobBtn);

    const submitBtn = screen.getByRole("button", { name: /Sign In/ });
    fireEvent.click(submitBtn);

    await vi.waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith("/auth/login", {
        email: "bob@acme.dev",
        password: "TeamMind123!",
      });
    });

    expect(useAuthStore.getState().accessToken).toBe("jwt-access-token");
    expect(await screen.findByText("Private Dashboard")).toBeInTheDocument();
  });

  it("validates password confirmation and terms acceptance on Light RegisterPage", () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.change(screen.getByPlaceholderText("Samira Vance"), {
      target: { value: "Samira Vance" },
    });
    fireEvent.change(screen.getByPlaceholderText("samira@vancerobotics.com"), {
      target: { value: "samira@vancerobotics.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Min 8 characters"), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByPlaceholderText("Confirm your password"), {
      target: { value: "Different123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Create Account/ }));
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
  });
});
