"use client"

import { useEffect, useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, Send, AlertCircle, ExternalLink, Sparkles, MessageCircle, Settings } from "lucide-react"
import { cn } from "@/lib/utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"

/**
 * Design Philosophy: Modern Minimalist with Gradient Accents
 * - Asymmetric two-column layout (chat left 70%, controls right 30%)
 * - Indigo (#4f46e5) + Cyan (#06b6d4) color scheme
 * - Glassmorphism effects with frosted glass cards
 * - Smooth animations and micro-interactions
 */

// Define available models based on Puter.js documentation
const AI_MODELS = [
  { id: "gpt-4o", name: "GPT-4o", description: "Most capable model" },
  { id: "claude-3-7-sonnet", name: "Claude 3.7 Sonnet", description: "Balanced performance" },
  { id: "llama-3-70b", name: "Llama 3 70B", description: "Open source powerhouse" },
  { id: "mistral-large", name: "Mistral Large", description: "Fast and efficient" },
  { id: "gemini-pro", name: "Gemini Pro", description: "Google's latest" },
]

interface Message {
  role: "user" | "assistant" | "system"
  content: string
}

export default function Home() {
  const [selectedModel, setSelectedModel] = useState<string>(AI_MODELS[0].id)
  const [prompt, setPrompt] = useState<string>("")
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [scriptStatus, setScriptStatus] = useState<"loading" | "loaded" | "error">("loading")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const puterRef = useRef<any>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [debugMode, setDebugMode] = useState<boolean>(false)

  // Load Puter.js script
  useEffect(() => {
    const script = document.createElement("script")
    script.src = "https://js.puter.com/v2/"
    script.async = true

    // Set a timeout to detect if script loading takes too long
    const timeoutId = setTimeout(() => {
      if (scriptStatus === "loading") {
        setScriptStatus("error")
        setErrorMessage("Puter.js script loading timed out. Please check your connection and try again.")
      }
    }, 10000) // 10 seconds timeout

    script.onload = () => {
      clearTimeout(timeoutId)
      setScriptStatus("loaded")

      // Check if puter object exists and store it in ref
      if (window.puter) {
        puterRef.current = window.puter
        console.log("Puter.js loaded successfully")

        // Add a welcome message
        setMessages([
          {
            role: "system",
            content: "Welcome to v0puter! Select an AI model and start chatting. Powered by Puter.js.",
          },
        ])
      } else {
        setScriptStatus("error")
        setErrorMessage("Puter.js loaded but the puter object is not available.")
      }
    }

    script.onerror = () => {
      clearTimeout(timeoutId)
      setScriptStatus("error")
      setErrorMessage("Failed to load Puter.js script. Please check your connection and try again.")
    }

    document.body.appendChild(script)

    return () => {
      clearTimeout(timeoutId)
      if (document.body.contains(script)) {
        document.body.removeChild(script)
      }
    }
  }, [])

  // Scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // Extract text content from Puter.js response object
  const extractTextFromResponse = (response: any): string => {
    if (debugMode) {
      console.log("Extracting text from response:", response)
    }

    // Handle string responses
    if (typeof response === "string") {
      try {
        // Check if the string is a JSON string with type/text structure
        const parsed = JSON.parse(response)
        if (parsed && Array.isArray(parsed)) {
          // Handle array of message objects
          return parsed
            .map((item: any) => {
              if (item && typeof item === "object" && "text" in item) {
                return item.text
              }
              return ""
            })
            .filter(Boolean)
            .join("\n")
        } else if (parsed && typeof parsed === "object") {
          // Handle single message object
          if ("text" in parsed) {
            return parsed.text
          }
        }
      } catch (e) {
        // Not a JSON string, return as is
        return response
      }
      return response
    }

    // Handle null or undefined
    if (!response) {
      return "No response received"
    }

    try {
      // Handle array responses (like in the screenshot)
      if (Array.isArray(response)) {
        return response
          .map((item: any) => {
            if (item && typeof item === "object" && "text" in item) {
              return item.text
            }
            return ""
          })
          .filter(Boolean)
          .join("\n")
      }

      // Try to extract text from common response structures
      if (response.message?.content?.text) {
        return response.message.content.text
      }

      if (response.text) {
        return response.text
      }

      if (response.content) {
        return typeof response.content === "string" ? response.content : JSON.stringify(response.content)
      }

      if (response.message?.content) {
        if (typeof response.message.content === "string") {
          return response.message.content
        }

        // Handle array of content objects
        if (Array.isArray(response.message.content)) {
          return response.message.content
            .map((item: any) => {
              if (item && typeof item === "object" && "text" in item) {
                return item.text
              }
              return ""
            })
            .filter(Boolean)
            .join("\n")
        }

        return JSON.stringify(response.message.content)
      }

      // If response has a toString method that's not the default Object.toString
      if (typeof response.toString === "function" && response.toString !== Object.prototype.toString) {
        const stringValue = response.toString()
        if (stringValue !== "[object Object]") {
          return stringValue
        }
      }

      // Last resort: stringify the entire response
      return JSON.stringify(response)
    } catch (error) {
      console.error("Error extracting text from response:", error)
      return "Error processing response"
    }
  }

  // Use the correct chat method based on Puter.js documentation
  const callPuterChat = async (promptText: string, model: string) => {
    try {
      // Make sure puter is available
      if (!puterRef.current) {
        throw new Error("Puter.js is not loaded")
      }

      if (debugMode) {
        console.log("Calling Puter AI chat with model:", model)
      }

      // Check if ai property exists
      if (!puterRef.current.ai) {
        console.error("puter.ai is not available")
        return "Sorry, the AI service is not available. This might be due to Puter.js API changes."
      }

      // Check if chat method exists
      if (typeof puterRef.current.ai.chat !== "function") {
        console.error("puter.ai.chat is not a function")
        return "Sorry, the chat method is not available in this version of Puter.js."
      }

      // According to docs, the chat method is the correct one to use
      const response = await puterRef.current.ai.chat(promptText, { model })

      if (debugMode) {
        console.log("Chat response:", response)
      }

      // Extract and return the text content from the response
      return extractTextFromResponse(response)
    } catch (error) {
      console.error("Error in callPuterChat:", error)
      throw error
    }
  }

  // Mock response for testing when Puter.js fails
  const getMockResponse = (prompt: string) => {
    if (prompt.toLowerCase().includes("hello") || prompt.toLowerCase().includes("hi")) {
      return "Hello! I'm a mock AI assistant. Puter.js isn't working correctly, but I can still chat with you in a limited way."
    }

    if (prompt.toLowerCase().includes("help")) {
      return "I'm currently running in mock mode because Puter.js isn't working correctly. Try checking the console for more information about the error."
    }

    return "I'm a mock AI assistant. The Puter.js API seems to be unavailable or has changed. This is a fallback response."
  }

  const handleSubmit = async () => {
    if (!prompt.trim() || isLoading) return

    try {
      setIsLoading(true)
      setErrorMessage(null)

      // Add user message
      const userMessage: Message = { role: "user", content: prompt }
      setMessages((prev) => [...prev, userMessage])
      const currentPrompt = prompt
      setPrompt("")

      let responseText: string

      // Try to use Puter.js if it's loaded
      if (scriptStatus === "loaded" && puterRef.current?.ai) {
        try {
          responseText = await callPuterChat(currentPrompt, selectedModel)
        } catch (puterError) {
          console.error("Error calling Puter.js:", puterError)
          // Fall back to mock response
          responseText = getMockResponse(currentPrompt)
        }
      } else {
        // Use mock response if Puter.js isn't available
        responseText = getMockResponse(currentPrompt)
      }

      // Add assistant message with the extracted text
      const assistantMessage: Message = {
        role: "assistant",
        content: responseText,
      }
      setMessages((prev) => [...prev, assistantMessage])
    } catch (error) {
      console.error("Error in handleSubmit:", error)
      setErrorMessage(error instanceof Error ? error.message : "An unknown error occurred")

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, there was an error processing your request. Please try again.",
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const currentModel = AI_MODELS.find((m) => m.id === selectedModel)

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/50 dark:border-slate-800/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-cyan-500 bg-clip-text text-transparent">
                  v0puter
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">AI Chat Interface</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="https://docs.puter.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex"
              >
                <Button variant="ghost" size="sm" className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-cyan-400">
                  <ExternalLink className="h-3 w-3 mr-1" />
                  Docs
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDebugMode(!debugMode)}
                className="text-slate-600 dark:text-slate-300"
              >
                <Settings className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {errorMessage && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chat Section - Left Column (70%) */}
          <div className="lg:col-span-2 flex flex-col">
            <Card className="flex-1 flex flex-col backdrop-blur-sm bg-white/90 dark:bg-slate-900/90 border-slate-200/50 dark:border-slate-800/50 shadow-xl">
              <CardHeader className="border-b border-slate-200/50 dark:border-slate-800/50 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-5 h-5 text-indigo-600 dark:text-cyan-400" />
                    <CardTitle>Chat</CardTitle>
                  </div>
                  {scriptStatus === "loading" && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Loading Puter.js...
                    </div>
                  )}
                  {scriptStatus === "error" && (
                    <div className="text-xs text-red-500 flex items-center gap-2">
                      <AlertCircle className="h-3 w-3" />
                      Using mock mode
                    </div>
                  )}
                  {scriptStatus === "loaded" && (
                    <div className="text-xs text-green-500 flex items-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                      Connected
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent className="flex-1 flex flex-col gap-4 p-6">
                {/* Messages Container */}
                <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                  {messages.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-100 to-cyan-100 dark:from-indigo-900/30 dark:to-cyan-900/30 flex items-center justify-center mx-auto mb-4">
                          <MessageCircle className="w-8 h-8 text-indigo-600 dark:text-cyan-400" />
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 font-medium">Select a model and start chatting</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Your conversation will appear here</p>
                      </div>
                    </div>
                  ) : (
                    messages.map((message, index) => (
                      <div
                        key={index}
                        className={cn(
                          "flex",
                          message.role === "user" ? "justify-end" : "justify-start"
                        )}
                      >
                        <div
                          className={cn(
                            "max-w-xs lg:max-w-md px-4 py-3 rounded-lg",
                            message.role === "user"
                              ? "bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-br-none shadow-lg"
                              : message.role === "system"
                                ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-bl-none"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-bl-none"
                          )}
                        >
                          <p className="text-sm leading-relaxed">{message.content}</p>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="flex gap-2 pt-4 border-t border-slate-200/50 dark:border-slate-800/50">
                  <Textarea
                    placeholder="Type your message here... (Shift+Enter for new line)"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault()
                        handleSubmit()
                      }
                    }}
                    className="flex-1 resize-none bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-cyan-400 focus:ring-indigo-500/20 dark:focus:ring-cyan-400/20"
                    disabled={isLoading}
                    rows={3}
                  />
                  <Button
                    onClick={handleSubmit}
                    disabled={isLoading || !prompt.trim()}
                    className="self-end bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white shadow-lg hover:shadow-xl transition-all"
                  >
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Control Panel - Right Column (30%) */}
          <div className="flex flex-col gap-6">
            {/* Model Selector Card */}
            <Card className="backdrop-blur-sm bg-white/90 dark:bg-slate-900/90 border-slate-200/50 dark:border-slate-800/50 shadow-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">AI Model</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select value={selectedModel} onValueChange={setSelectedModel}>
                  <SelectTrigger className="bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-cyan-400 focus:ring-indigo-500/20 dark:focus:ring-cyan-400/20">
                    <SelectValue placeholder="Select a model" />
                  </SelectTrigger>
                  <SelectContent>
                    {AI_MODELS.map((model) => (
                      <SelectItem key={model.id} value={model.id}>
                        <div className="flex flex-col">
                          <span className="font-medium">{model.name}</span>
                          <span className="text-xs text-slate-500">{model.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {currentModel && (
                  <div className="p-3 rounded-lg bg-gradient-to-br from-indigo-50 to-cyan-50 dark:from-indigo-900/20 dark:to-cyan-900/20 border border-indigo-200 dark:border-indigo-800/50">
                    <p className="text-xs font-medium text-indigo-900 dark:text-indigo-200">{currentModel.name}</p>
                    <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-1">{currentModel.description}</p>
                  </div>
                )}

                {debugMode && (
                  <div className="mt-4 p-2 bg-slate-100 dark:bg-slate-800 rounded-md text-xs font-mono overflow-auto max-h-32 space-y-1">
                    <p>
                      <span className="text-slate-500">Status:</span> {scriptStatus}
                    </p>
                    <p>
                      <span className="text-slate-500">Model:</span> {selectedModel}
                    </p>
                    <p>
                      <span className="text-slate-500">Puter:</span> {puterRef.current ? "✓" : "✗"}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Info Card */}
            <Card className="backdrop-blur-sm bg-white/90 dark:bg-slate-900/90 border-slate-200/50 dark:border-slate-800/50 shadow-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">About</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Powered by</p>
                  <p className="text-sm text-slate-700 dark:text-slate-200">Puter.js API</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</p>
                  <div className="flex items-center gap-2">
                    {scriptStatus === "loaded" ? (
                      <>
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                        <span className="text-sm text-green-600 dark:text-green-400">Connected</span>
                      </>
                    ) : scriptStatus === "loading" ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-blue-500" />
                        <span className="text-sm text-blue-600 dark:text-blue-400">Loading...</span>
                      </>
                    ) : (
                      <>
                        <div className="w-2 h-2 bg-red-500 rounded-full" />
                        <span className="text-sm text-red-600 dark:text-red-400">Offline</span>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <style>{`
        @import url("https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap");
        
        body {
          font-family: "Inter", sans-serif;
        }
        
        h1, h2, h3, h4, h5, h6 {
          font-family: "Poppins", sans-serif;
          font-weight: 600;
        }
      `}</style>
    </main>
  )
}

// Add this type declaration at the end of the file
declare global {
  interface Window {
    puter?: any
  }
}
