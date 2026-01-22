import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Users,
  TrendingUp,
  Activity,
  CheckSquare,
  Plus,
  Search,
  Phone,
  Mail,
  Building,
  Calendar,
  Sparkles,
  GripVertical,
  MoreHorizontal,
  Trash2,
  Edit,
  MessageSquare,
  DollarSign,
  Target,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Star,
  Loader2,
  Sun,
  Moon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import ContactORM, {
  type ContactModel,
} from "@/sdk/database/orm/orm_contact";
import DealORM, {
  type DealModel,
  DealStage,
  DealPriority,
} from "@/sdk/database/orm/orm_deal";
import ActivityORM, {
  type ActivityModel,
  ActivityType,
} from "@/sdk/database/orm/orm_activity";
import TaskORM, {
  type TaskModel,
  TaskStatus,
  TaskPriority,
} from "@/sdk/database/orm/orm_task";
import { requestOpenAIGPTChat } from "@/sdk/api-clients/688a0b64dc79a2533460892c/requestOpenAIGPTChat";

export const Route = createFileRoute("/")({
  component: CRMApp,
});

// Form Schemas
const contactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  company: z.string().optional(),
  notes: z.string().optional(),
});

const dealSchema = z.object({
  title: z.string().min(1, "Title is required"),
  value: z.coerce.number().min(0, "Value must be positive"),
  contact_id: z.string().min(1, "Contact is required"),
  stage: z.nativeEnum(DealStage),
  priority: z.nativeEnum(DealPriority),
  expected_close_date: z.string().optional(),
});

const activitySchema = z.object({
  type: z.nativeEnum(ActivityType),
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  contact_id: z.string().optional(),
  deal_id: z.string().optional(),
  due_date: z.string().optional(),
});

const taskSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  contact_id: z.string().optional(),
  deal_id: z.string().optional(),
  due_date: z.string().optional(),
  priority: z.nativeEnum(TaskPriority),
});

type ContactFormData = z.infer<typeof contactSchema>;
type DealFormData = z.infer<typeof dealSchema>;
type ActivityFormData = z.infer<typeof activitySchema>;
type TaskFormData = z.infer<typeof taskSchema>;

// Helper functions
const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

const formatDate = (timestamp: string) => {
  if (!timestamp) return "";
  const date = new Date(parseInt(timestamp) * 1000);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const getStageName = (stage: DealStage) => {
  const names: Record<DealStage, string> = {
    [DealStage.Unspecified]: "Unspecified",
    [DealStage.Lead]: "Lead",
    [DealStage.Qualified]: "Qualified",
    [DealStage.Proposal]: "Proposal",
    [DealStage.Negotiation]: "Negotiation",
    [DealStage.ClosedWon]: "Closed Won",
    [DealStage.ClosedLost]: "Closed Lost",
  };
  return names[stage] || "Unknown";
};

const getStageColor = (stage: DealStage) => {
  const colors: Record<DealStage, string> = {
    [DealStage.Unspecified]: "bg-gray-100 text-gray-800",
    [DealStage.Lead]: "bg-blue-100 text-blue-800",
    [DealStage.Qualified]: "bg-purple-100 text-purple-800",
    [DealStage.Proposal]: "bg-yellow-100 text-yellow-800",
    [DealStage.Negotiation]: "bg-orange-100 text-orange-800",
    [DealStage.ClosedWon]: "bg-green-100 text-green-800",
    [DealStage.ClosedLost]: "bg-red-100 text-red-800",
  };
  return colors[stage] || "bg-gray-100 text-gray-800";
};

const getPriorityName = (priority: DealPriority | TaskPriority) => {
  const names: Record<number, string> = {
    0: "Unspecified",
    1: "Low",
    2: "Medium",
    3: "High",
  };
  return names[priority] || "Unknown";
};

const getPriorityColor = (priority: DealPriority | TaskPriority) => {
  const colors: Record<number, string> = {
    0: "bg-gray-100 text-gray-800",
    1: "bg-green-100 text-green-800",
    2: "bg-yellow-100 text-yellow-800",
    3: "bg-red-100 text-red-800",
  };
  return colors[priority] || "bg-gray-100 text-gray-800";
};

const getActivityTypeName = (type: ActivityType) => {
  const names: Record<ActivityType, string> = {
    [ActivityType.Unspecified]: "Unspecified",
    [ActivityType.Call]: "Call",
    [ActivityType.Email]: "Email",
    [ActivityType.Meeting]: "Meeting",
    [ActivityType.Task]: "Task",
    [ActivityType.Note]: "Note",
  };
  return names[type] || "Unknown";
};

const getActivityIcon = (type: ActivityType) => {
  switch (type) {
    case ActivityType.Call:
      return Phone;
    case ActivityType.Email:
      return Mail;
    case ActivityType.Meeting:
      return Calendar;
    case ActivityType.Task:
      return CheckSquare;
    case ActivityType.Note:
      return MessageSquare;
    default:
      return Activity;
  }
};

const getTaskStatusName = (status: TaskStatus) => {
  const names: Record<TaskStatus, string> = {
    [TaskStatus.Unspecified]: "Unspecified",
    [TaskStatus.Pending]: "Pending",
    [TaskStatus.InProgress]: "In Progress",
    [TaskStatus.Completed]: "Completed",
    [TaskStatus.Cancelled]: "Cancelled",
  };
  return names[status] || "Unknown";
};

function CRMApp() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [contacts, setContacts] = useState<ContactModel[]>([]);
  const [deals, setDeals] = useState<DealModel[]>([]);
  const [activities, setActivities] = useState<ActivityModel[]>([]);
  const [tasks, setTasks] = useState<TaskModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("all");

  // Dialog states
  const [contactDialogOpen, setContactDialogOpen] = useState(false);
  const [dealDialogOpen, setDealDialogOpen] = useState(false);
  const [activityDialogOpen, setActivityDialogOpen] = useState(false);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactModel | null>(null);
  const [editingDeal, setEditingDeal] = useState<DealModel | null>(null);
  const [deletingItem, setDeletingItem] = useState<{
    type: "contact" | "deal" | "activity" | "task";
    id: string;
  } | null>(null);

  // AI states
  const [aiLoading, setAiLoading] = useState(false);
  const [aiInsights, setAiInsights] = useState<string>("");
  const [aiEmailDraft, setAiEmailDraft] = useState<string>("");
  const [selectedContactForAI, setSelectedContactForAI] = useState<ContactModel | null>(null);
  const [aiInsightsDialogOpen, setAiInsightsDialogOpen] = useState(false);
  const [aiEmailDialogOpen, setAiEmailDialogOpen] = useState(false);

  // Theme state
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("crm-theme");
      if (stored === "dark" || stored === "light") return stored;
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return "light";
  });

  // Apply theme to document
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("crm-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  // Load data
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [contactsData, dealsData, activitiesData, tasksData] =
        await Promise.all([
          ContactORM.getInstance().getAllContact(),
          DealORM.getInstance().getAllDeal(),
          ActivityORM.getInstance().getAllActivity(),
          TaskORM.getInstance().getAllTask(),
        ]);
      setContacts(contactsData);
      setDeals(dealsData);
      setActivities(activitiesData);
      setTasks(tasksData);
    } catch (error) {
      console.error("Error loading data:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  // Filter functions
  const filteredContacts = contacts.filter(
    (contact) =>
      contact.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contact.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (contact.company?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
  );

  const filteredDeals = deals.filter((deal) => {
    const matchesSearch =
      deal.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStage =
      stageFilter === "all" || deal.stage === parseInt(stageFilter);
    return matchesSearch && matchesStage;
  });

  // Contact CRUD
  const contactForm = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      company: "",
      notes: "",
    },
  });

  const handleContactSubmit = async (data: ContactFormData) => {
    try {
      if (editingContact) {
        await ContactORM.getInstance().setContactById(editingContact.id, {
          ...editingContact,
          ...data,
        } as ContactModel);
        toast.success("Contact updated successfully");
      } else {
        await ContactORM.getInstance().insertContact([data as ContactModel]);
        toast.success("Contact created successfully");
      }
      setContactDialogOpen(false);
      setEditingContact(null);
      contactForm.reset();
      loadAllData();
    } catch (error) {
      console.error("Error saving contact:", error);
      toast.error("Failed to save contact");
    }
  };

  const openEditContact = (contact: ContactModel) => {
    setEditingContact(contact);
    contactForm.reset({
      name: contact.name,
      email: contact.email,
      phone: contact.phone || "",
      company: contact.company || "",
      notes: contact.notes || "",
    });
    setContactDialogOpen(true);
  };

  // Deal CRUD
  const dealForm = useForm<DealFormData>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      title: "",
      value: 0,
      contact_id: "",
      stage: DealStage.Lead,
      priority: DealPriority.Medium,
      expected_close_date: "",
    },
  });

  const handleDealSubmit = async (data: DealFormData) => {
    try {
      if (editingDeal) {
        await DealORM.getInstance().setDealById(editingDeal.id, {
          ...editingDeal,
          ...data,
        } as DealModel);
        toast.success("Deal updated successfully");

        // Generate AI task for deal stage change
        if (data.stage !== editingDeal.stage) {
          await generateAITask(data, contacts.find(c => c.id === data.contact_id));
        }
      } else {
        const [newDeal] = await DealORM.getInstance().insertDeal([data as DealModel]);
        toast.success("Deal created successfully");

        // Score the new deal with AI
        if (newDeal) {
          await scoreDealWithAI(newDeal);
        }
      }
      setDealDialogOpen(false);
      setEditingDeal(null);
      dealForm.reset();
      loadAllData();
    } catch (error) {
      console.error("Error saving deal:", error);
      toast.error("Failed to save deal");
    }
  };

  const openEditDeal = (deal: DealModel) => {
    setEditingDeal(deal);
    dealForm.reset({
      title: deal.title,
      value: deal.value,
      contact_id: deal.contact_id,
      stage: deal.stage,
      priority: deal.priority,
      expected_close_date: deal.expected_close_date || "",
    });
    setDealDialogOpen(true);
  };

  const updateDealStage = async (dealId: string, newStage: DealStage) => {
    const deal = deals.find((d) => d.id === dealId);
    if (!deal) return;

    try {
      await DealORM.getInstance().setDealById(dealId, {
        ...deal,
        stage: newStage,
      });
      toast.success(`Deal moved to ${getStageName(newStage)}`);

      // Generate AI task for stage change
      await generateAITask({ ...deal, stage: newStage }, contacts.find(c => c.id === deal.contact_id));

      loadAllData();
    } catch (error) {
      console.error("Error updating deal stage:", error);
      toast.error("Failed to update deal");
    }
  };

  // Activity CRUD
  const activityForm = useForm<ActivityFormData>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: ActivityType.Call,
      title: "",
      description: "",
      contact_id: "",
      deal_id: "",
      due_date: "",
    },
  });

  const handleActivitySubmit = async (data: ActivityFormData) => {
    try {
      await ActivityORM.getInstance().insertActivity([
        {
          ...data,
          completed: false,
        } as ActivityModel,
      ]);
      toast.success("Activity logged successfully");
      setActivityDialogOpen(false);
      activityForm.reset();
      loadAllData();
    } catch (error) {
      console.error("Error saving activity:", error);
      toast.error("Failed to log activity");
    }
  };

  const toggleActivityComplete = async (activity: ActivityModel) => {
    try {
      await ActivityORM.getInstance().setActivityById(activity.id, {
        ...activity,
        completed: !activity.completed,
        completed_at: !activity.completed
          ? Math.floor(Date.now() / 1000).toString()
          : null,
      });
      loadAllData();
    } catch (error) {
      console.error("Error updating activity:", error);
      toast.error("Failed to update activity");
    }
  };

  // Task CRUD
  const taskForm = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      contact_id: "",
      deal_id: "",
      due_date: "",
      priority: TaskPriority.Medium,
    },
  });

  const handleTaskSubmit = async (data: TaskFormData) => {
    try {
      await TaskORM.getInstance().insertTask([
        {
          ...data,
          status: TaskStatus.Pending,
          is_ai_generated: false,
        } as TaskModel,
      ]);
      toast.success("Task created successfully");
      setTaskDialogOpen(false);
      taskForm.reset();
      loadAllData();
    } catch (error) {
      console.error("Error saving task:", error);
      toast.error("Failed to create task");
    }
  };

  const updateTaskStatus = async (task: TaskModel, status: TaskStatus) => {
    try {
      await TaskORM.getInstance().setTaskById(task.id, {
        ...task,
        status,
      });
      loadAllData();
    } catch (error) {
      console.error("Error updating task:", error);
      toast.error("Failed to update task");
    }
  };

  // Delete handler
  const handleDelete = async () => {
    if (!deletingItem) return;

    try {
      switch (deletingItem.type) {
        case "contact":
          await ContactORM.getInstance().deleteContactById(deletingItem.id);
          break;
        case "deal":
          await DealORM.getInstance().deleteDealById(deletingItem.id);
          break;
        case "activity":
          await ActivityORM.getInstance().deleteActivityById(deletingItem.id);
          break;
        case "task":
          await TaskORM.getInstance().deleteTaskById(deletingItem.id);
          break;
      }
      toast.success(`${deletingItem.type} deleted successfully`);
      setDeleteDialogOpen(false);
      setDeletingItem(null);
      loadAllData();
    } catch (error) {
      console.error("Error deleting:", error);
      toast.error(`Failed to delete ${deletingItem.type}`);
    }
  };

  // AI Functions
  const generateContactInsights = async (contact: ContactModel) => {
    setSelectedContactForAI(contact);
    setAiLoading(true);
    setAiInsightsDialogOpen(true);

    const contactDeals = deals.filter((d) => d.contact_id === contact.id);
    const contactActivities = activities.filter(
      (a) => a.contact_id === contact.id
    );

    const prompt = `You are a CRM AI assistant. Analyze this contact and provide actionable insights.

Contact: ${contact.name}
Email: ${contact.email}
Company: ${contact.company || "Not specified"}
Notes: ${contact.notes || "None"}

Related Deals (${contactDeals.length}):
${contactDeals.map((d) => `- ${d.title}: ${formatCurrency(d.value)} (${getStageName(d.stage)})`).join("\n")}

Recent Activities (${contactActivities.length}):
${contactActivities.slice(0, 5).map((a) => `- ${getActivityTypeName(a.type)}: ${a.title}`).join("\n")}

Provide 3-4 specific, actionable insights including:
1. Best next action to take
2. Optimal follow-up timing
3. Communication approach recommendation
4. Deal prioritization advice (if applicable)

Keep your response concise and actionable.`;

    try {
      const response = await requestOpenAIGPTChat({
        body: {
          model: "MaaS_4.1",
          messages: [
            {
              role: "system",
              content:
                "You are an expert sales advisor. Provide concise, actionable insights.",
            },
            { role: "user", content: prompt },
          ],
        },
      });

      if (response.data?.choices?.[0]?.message?.content) {
        setAiInsights(response.data.choices[0].message.content);
      } else {
        setAiInsights("Unable to generate insights at this time.");
      }
    } catch (error) {
      console.error("AI error:", error);
      setAiInsights("Failed to generate insights. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  const generateEmailDraft = async (contact: ContactModel) => {
    setSelectedContactForAI(contact);
    setAiLoading(true);
    setAiEmailDialogOpen(true);

    const contactDeals = deals.filter((d) => d.contact_id === contact.id);
    const lastActivity = activities
      .filter((a) => a.contact_id === contact.id)
      .sort((a, b) => parseInt(b.create_time) - parseInt(a.create_time))[0];

    const prompt = `Draft a professional follow-up email for this contact.

Contact: ${contact.name}
Company: ${contact.company || "their company"}
${contactDeals.length > 0 ? `Active Deal: ${contactDeals[0].title} (${formatCurrency(contactDeals[0].value)})` : "No active deals"}
${lastActivity ? `Last Interaction: ${getActivityTypeName(lastActivity.type)} - ${lastActivity.title}` : "No recent interactions"}

Write a personalized, professional email that:
1. References our previous interaction (if any)
2. Provides value or moves the relationship forward
3. Has a clear call-to-action
4. Maintains a friendly but professional tone

Format: Include Subject line, then the email body.`;

    try {
      const response = await requestOpenAIGPTChat({
        body: {
          model: "MaaS_4.1",
          messages: [
            {
              role: "system",
              content:
                "You are an expert sales email writer. Write compelling, personalized emails.",
            },
            { role: "user", content: prompt },
          ],
        },
      });

      if (response.data?.choices?.[0]?.message?.content) {
        setAiEmailDraft(response.data.choices[0].message.content);
      } else {
        setAiEmailDraft("Unable to generate email at this time.");
      }
    } catch (error) {
      console.error("AI error:", error);
      setAiEmailDraft("Failed to generate email. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  const scoreDealWithAI = async (deal: DealModel) => {
    const contact = contacts.find((c) => c.id === deal.contact_id);
    const dealActivities = activities.filter((a) => a.deal_id === deal.id);

    const prompt = `Score this sales deal from 0-100 based on likelihood to close.

Deal: ${deal.title}
Value: ${formatCurrency(deal.value)}
Stage: ${getStageName(deal.stage)}
Priority: ${getPriorityName(deal.priority)}
Contact: ${contact?.name || "Unknown"}
Company: ${contact?.company || "Unknown"}
Activities: ${dealActivities.length} logged interactions

Respond with ONLY a number from 0-100.`;

    try {
      const response = await requestOpenAIGPTChat({
        body: {
          model: "MaaS_4.1",
          messages: [
            {
              role: "system",
              content: "You are a sales scoring AI. Respond only with a number 0-100.",
            },
            { role: "user", content: prompt },
          ],
        },
      });

      const scoreText = response.data?.choices?.[0]?.message?.content || "50";
      const score = parseInt(scoreText.replace(/\D/g, "")) || 50;
      const clampedScore = Math.min(100, Math.max(0, score));

      await DealORM.getInstance().setDealById(deal.id, {
        ...deal,
        ai_score: clampedScore,
      });

      loadAllData();
    } catch (error) {
      console.error("AI scoring error:", error);
    }
  };

  const generateAITask = async (deal: DealFormData | DealModel, contact: ContactModel | undefined) => {
    const prompt = `Generate a follow-up task for this deal stage change.

Deal: ${deal.title}
New Stage: ${getStageName(deal.stage)}
Contact: ${contact?.name || "Unknown"}
Company: ${contact?.company || "Unknown"}

Provide a single, specific task title (max 100 chars) for the sales rep to follow up.
Example: "Schedule demo call with John at Acme Corp"`;

    try {
      const response = await requestOpenAIGPTChat({
        body: {
          model: "MaaS_4.1",
          messages: [
            {
              role: "system",
              content: "You are a sales task generator. Respond with only the task title.",
            },
            { role: "user", content: prompt },
          ],
        },
      });

      const taskTitle =
        response.data?.choices?.[0]?.message?.content?.slice(0, 100) ||
        `Follow up on ${deal.title}`;

      await TaskORM.getInstance().insertTask([
        {
          title: taskTitle,
          description: `AI-generated task for deal: ${deal.title}`,
          contact_id: contact?.id || null,
          deal_id: "id" in deal ? deal.id : null,
          priority: TaskPriority.Medium,
          status: TaskStatus.Pending,
          is_ai_generated: true,
        } as TaskModel,
      ]);

      toast.success("AI generated a follow-up task");
      loadAllData();
    } catch (error) {
      console.error("AI task generation error:", error);
    }
  };

  // Dashboard metrics
  const totalPipelineValue = deals
    .filter((d) => d.stage !== DealStage.ClosedLost && d.stage !== DealStage.ClosedWon)
    .reduce((sum, d) => sum + d.value, 0);

  const closedWonValue = deals
    .filter((d) => d.stage === DealStage.ClosedWon)
    .reduce((sum, d) => sum + d.value, 0);

  const conversionRate = deals.length > 0
    ? (
        (deals.filter((d) => d.stage === DealStage.ClosedWon).length /
          deals.length) *
        100
      ).toFixed(1)
    : "0";

  const pendingTasks = tasks.filter(
    (t) => t.status === TaskStatus.Pending || t.status === TaskStatus.InProgress
  ).length;

  // Pipeline stages for Kanban
  const pipelineStages = [
    DealStage.Lead,
    DealStage.Qualified,
    DealStage.Proposal,
    DealStage.Negotiation,
    DealStage.ClosedWon,
    DealStage.ClosedLost,
  ];

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-40">
        <div className="container flex h-14 sm:h-16 items-center justify-between px-3 sm:px-4">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
            <h1 className="text-lg sm:text-xl font-bold">Konekt</h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search..."
                className="w-48 md:w-64 pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Mudar para modo escuro" : "Mudar para modo claro"}
              className="h-9 w-9 sm:h-10 sm:w-10"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <Sun className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
            </Button>
          </div>
        </div>
        {/* Mobile Search */}
        <div className="sm:hidden border-t px-3 py-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search..."
              className="w-full pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container px-3 sm:px-4 py-4 sm:py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4 sm:mb-6 w-full flex-wrap h-auto gap-1 sm:gap-0">
            <TabsTrigger value="dashboard" className="flex-1 min-w-[80px] text-xs sm:text-sm">
              <TrendingUp className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Dashboard</span>
              <span className="sm:hidden">Dash</span>
            </TabsTrigger>
            <TabsTrigger value="contacts" className="flex-1 min-w-[80px] text-xs sm:text-sm">
              <Users className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Contacts</span>
              <span className="sm:hidden">Contact</span>
            </TabsTrigger>
            <TabsTrigger value="deals" className="flex-1 min-w-[80px] text-xs sm:text-sm">
              <DollarSign className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
              Deals
            </TabsTrigger>
            <TabsTrigger value="activities" className="flex-1 min-w-[80px] text-xs sm:text-sm">
              <Activity className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Activities</span>
              <span className="sm:hidden">Activity</span>
            </TabsTrigger>
            <TabsTrigger value="tasks" className="flex-1 min-w-[80px] text-xs sm:text-sm">
              <CheckSquare className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
              Tasks
            </TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard">
            <div className="grid gap-3 sm:gap-4 md:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Pipeline
                  </CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {formatCurrency(totalPipelineValue)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {deals.filter(
                      (d) =>
                        d.stage !== DealStage.ClosedWon &&
                        d.stage !== DealStage.ClosedLost
                    ).length}{" "}
                    active deals
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">
                    Closed Won
                  </CardTitle>
                  <ArrowUpRight className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {formatCurrency(closedWonValue)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {deals.filter((d) => d.stage === DealStage.ClosedWon).length}{" "}
                    deals won
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">
                    Conversion Rate
                  </CardTitle>
                  <Target className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{conversionRate}%</div>
                  <p className="text-xs text-muted-foreground">
                    Of all deals closed won
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">
                    Pending Tasks
                  </CardTitle>
                  <CheckSquare className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{pendingTasks}</div>
                  <p className="text-xs text-muted-foreground">
                    {tasks.filter((t) => t.is_ai_generated).length} AI-generated
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <div className="mt-4 sm:mt-6 grid gap-4 sm:gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Recent Activities</CardTitle>
                  <CardDescription>Latest logged interactions</CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-4">
                      {activities.slice(0, 10).map((activity) => {
                        const Icon = getActivityIcon(activity.type);
                        const contact = contacts.find(
                          (c) => c.id === activity.contact_id
                        );
                        return (
                          <div
                            key={activity.id}
                            className="flex items-start gap-3"
                          >
                            <div className="rounded-full bg-primary/10 p-2">
                              <Icon className="h-4 w-4 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                {activity.title}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {contact?.name || "Unknown"} -{" "}
                                {formatDate(activity.create_time)}
                              </p>
                            </div>
                            {activity.completed && (
                              <Badge variant="secondary">Done</Badge>
                            )}
                          </div>
                        );
                      })}
                      {activities.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-8">
                          No activities logged yet
                        </p>
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Top Deals</CardTitle>
                  <CardDescription>Highest value opportunities</CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-4">
                      {deals
                        .filter(
                          (d) =>
                            d.stage !== DealStage.ClosedWon &&
                            d.stage !== DealStage.ClosedLost
                        )
                        .sort((a, b) => b.value - a.value)
                        .slice(0, 10)
                        .map((deal) => {
                          const contact = contacts.find(
                            (c) => c.id === deal.contact_id
                          );
                          return (
                            <div
                              key={deal.id}
                              className="flex items-center justify-between"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium truncate">
                                  {deal.title}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {contact?.name || "Unknown"}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                {deal.ai_score !== null &&
                                  deal.ai_score !== undefined && (
                                    <Badge
                                      variant="outline"
                                      className="flex items-center gap-1"
                                    >
                                      <Star className="h-3 w-3" />
                                      {deal.ai_score}
                                    </Badge>
                                  )}
                                <span className="font-medium">
                                  {formatCurrency(deal.value)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      {deals.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-8">
                          No deals yet
                        </p>
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Contacts Tab */}
          <TabsContent value="contacts">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold">Contacts</h2>
                <p className="text-sm text-muted-foreground">
                  {filteredContacts.length} contacts
                </p>
              </div>
              <Dialog
                open={contactDialogOpen}
                onOpenChange={(open) => {
                  setContactDialogOpen(open);
                  if (!open) {
                    setEditingContact(null);
                    contactForm.reset();
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button className="w-full sm:w-auto">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Contact
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {editingContact ? "Edit Contact" : "Add New Contact"}
                    </DialogTitle>
                    <DialogDescription>
                      {editingContact
                        ? "Update the contact details below."
                        : "Fill in the contact details below."}
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...contactForm}>
                    <form
                      onSubmit={contactForm.handleSubmit(handleContactSubmit)}
                      className="space-y-4"
                    >
                      <FormField
                        control={contactForm.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name</FormLabel>
                            <FormControl>
                              <Input placeholder="John Doe" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={contactForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="john@example.com"
                                type="email"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={contactForm.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone</FormLabel>
                            <FormControl>
                              <Input placeholder="+1 234 567 890" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={contactForm.control}
                        name="company"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Company</FormLabel>
                            <FormControl>
                              <Input placeholder="Acme Inc" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={contactForm.control}
                        name="notes"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Notes</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Additional notes..."
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <DialogFooter>
                        <Button type="submit">
                          {editingContact ? "Update" : "Create"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-3 sm:gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
              {filteredContacts.map((contact) => {
                const contactDeals = deals.filter(
                  (d) => d.contact_id === contact.id
                );
                return (
                  <Card key={contact.id} className="relative">
                    <CardHeader className="pb-2 sm:pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-base sm:text-lg truncate">
                            {contact.name}
                          </CardTitle>
                          <CardDescription className="text-xs sm:text-sm truncate">{contact.email}</CardDescription>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => openEditContact(contact)}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => generateContactInsights(contact)}
                            >
                              <Sparkles className="mr-2 h-4 w-4" />
                              AI Insights
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => generateEmailDraft(contact)}
                            >
                              <Mail className="mr-2 h-4 w-4" />
                              Draft Email
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => {
                                setDeletingItem({
                                  type: "contact",
                                  id: contact.id,
                                });
                                setDeleteDialogOpen(true);
                              }}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-2 sm:pt-3">
                      <div className="space-y-2 text-xs sm:text-sm">
                        {contact.phone && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Phone className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                            <span className="truncate">{contact.phone}</span>
                          </div>
                        )}
                        {contact.company && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Building className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                            <span className="truncate">{contact.company}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2 pt-2">
                          <Badge variant="secondary" className="text-xs">
                            {contactDeals.length} deals
                          </Badge>
                          {contactDeals.length > 0 && (
                            <Badge variant="outline" className="text-xs">
                              {formatCurrency(
                                contactDeals.reduce((sum, d) => sum + d.value, 0)
                              )}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {filteredContacts.length === 0 && (
                <div className="col-span-full text-center py-12">
                  <Users className="mx-auto h-12 w-12 text-muted-foreground" />
                  <p className="mt-4 text-lg font-medium">No contacts found</p>
                  <p className="text-muted-foreground">
                    {searchQuery
                      ? "Try a different search term"
                      : "Add your first contact to get started"}
                  </p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Deals Tab - Pipeline View */}
          <TabsContent value="deals">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 w-full sm:w-auto">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold">Deal Pipeline</h2>
                  <p className="text-sm text-muted-foreground">
                    {deals.length} total deals
                  </p>
                </div>
                <Select value={stageFilter} onValueChange={setStageFilter}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Filter by stage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Stages</SelectItem>
                    {pipelineStages.map((stage) => (
                      <SelectItem key={stage} value={stage.toString()}>
                        {getStageName(stage)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Dialog
                open={dealDialogOpen}
                onOpenChange={(open) => {
                  setDealDialogOpen(open);
                  if (!open) {
                    setEditingDeal(null);
                    dealForm.reset();
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button className="w-full sm:w-auto">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Deal
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {editingDeal ? "Edit Deal" : "Add New Deal"}
                    </DialogTitle>
                    <DialogDescription>
                      {editingDeal
                        ? "Update the deal details below."
                        : "Fill in the deal details below."}
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...dealForm}>
                    <form
                      onSubmit={dealForm.handleSubmit(handleDealSubmit)}
                      className="space-y-4"
                    >
                      <FormField
                        control={dealForm.control}
                        name="title"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Enterprise License Deal"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={dealForm.control}
                        name="value"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Value ($)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="10000"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={dealForm.control}
                        name="contact_id"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              value={field.value}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select a contact" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {contacts.map((contact) => (
                                  <SelectItem
                                    key={contact.id}
                                    value={contact.id}
                                  >
                                    {contact.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                          control={dealForm.control}
                          name="stage"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Stage</FormLabel>
                              <Select
                                onValueChange={(val) =>
                                  field.onChange(parseInt(val))
                                }
                                value={field.value?.toString()}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select stage" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {pipelineStages.map((stage) => (
                                    <SelectItem
                                      key={stage}
                                      value={stage.toString()}
                                    >
                                      {getStageName(stage)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={dealForm.control}
                          name="priority"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Priority</FormLabel>
                              <Select
                                onValueChange={(val) =>
                                  field.onChange(parseInt(val))
                                }
                                value={field.value?.toString()}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select priority" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="1">Low</SelectItem>
                                  <SelectItem value="2">Medium</SelectItem>
                                  <SelectItem value="3">High</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={dealForm.control}
                        name="expected_close_date"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Expected Close Date</FormLabel>
                            <FormControl>
                              <Input type="date" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <DialogFooter>
                        <Button type="submit">
                          {editingDeal ? "Update" : "Create"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            {/* Kanban Pipeline */}
            <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-4">
              {pipelineStages.map((stage) => {
                const stageDeals = filteredDeals.filter(
                  (d) => d.stage === stage
                );
                const stageValue = stageDeals.reduce(
                  (sum, d) => sum + d.value,
                  0
                );
                return (
                  <div
                    key={stage}
                    className="flex-shrink-0 w-64 sm:w-72"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const dealId = e.dataTransfer.getData("dealId");
                      if (dealId) {
                        updateDealStage(dealId, stage);
                      }
                    }}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{getStageName(stage)}</h3>
                        <p className="text-sm text-muted-foreground">
                          {stageDeals.length} deals - {formatCurrency(stageValue)}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3 min-h-[200px] rounded-lg bg-muted/50 p-3">
                      {stageDeals.map((deal) => {
                        const contact = contacts.find(
                          (c) => c.id === deal.contact_id
                        );
                        return (
                          <Card
                            key={deal.id}
                            className="cursor-grab active:cursor-grabbing"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData("dealId", deal.id);
                            }}
                          >
                            <CardContent className="p-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <GripVertical className="h-4 w-4 text-muted-foreground" />
                                  <div>
                                    <p className="font-medium text-sm">
                                      {deal.title}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      {contact?.name}
                                    </p>
                                  </div>
                                </div>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6"
                                    >
                                      <MoreHorizontal className="h-3 w-3" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                      onClick={() => openEditDeal(deal)}
                                    >
                                      <Edit className="mr-2 h-4 w-4" />
                                      Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => scoreDealWithAI(deal)}
                                    >
                                      <Sparkles className="mr-2 h-4 w-4" />
                                      AI Score
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className="text-destructive"
                                      onClick={() => {
                                        setDeletingItem({
                                          type: "deal",
                                          id: deal.id,
                                        });
                                        setDeleteDialogOpen(true);
                                      }}
                                    >
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                              <div className="mt-2 flex items-center justify-between">
                                <span className="font-semibold text-sm">
                                  {formatCurrency(deal.value)}
                                </span>
                                <div className="flex items-center gap-1">
                                  {deal.ai_score !== null &&
                                    deal.ai_score !== undefined && (
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "text-xs",
                                          deal.ai_score >= 70
                                            ? "border-green-500 text-green-600"
                                            : deal.ai_score >= 40
                                              ? "border-yellow-500 text-yellow-600"
                                              : "border-red-500 text-red-600"
                                        )}
                                      >
                                        <Star className="mr-1 h-3 w-3" />
                                        {deal.ai_score}
                                      </Badge>
                                    )}
                                  <Badge
                                    className={cn(
                                      "text-xs",
                                      getPriorityColor(deal.priority)
                                    )}
                                  >
                                    {getPriorityName(deal.priority)}
                                  </Badge>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                      {stageDeals.length === 0 && (
                        <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">
                          No deals
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          {/* Activities Tab */}
          <TabsContent value="activities">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold">Activities</h2>
                <p className="text-sm text-muted-foreground">
                  {activities.length} activities logged
                </p>
              </div>
              <Dialog
                open={activityDialogOpen}
                onOpenChange={setActivityDialogOpen}
              >
                <DialogTrigger asChild>
                  <Button className="w-full sm:w-auto">
                    <Plus className="mr-2 h-4 w-4" />
                    Log Activity
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Log Activity</DialogTitle>
                    <DialogDescription>
                      Record an interaction with a contact or deal.
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...activityForm}>
                    <form
                      onSubmit={activityForm.handleSubmit(handleActivitySubmit)}
                      className="space-y-4"
                    >
                      <FormField
                        control={activityForm.control}
                        name="type"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Type</FormLabel>
                            <Select
                              onValueChange={(val) =>
                                field.onChange(parseInt(val))
                              }
                              value={field.value?.toString()}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="1">Call</SelectItem>
                                <SelectItem value="2">Email</SelectItem>
                                <SelectItem value="3">Meeting</SelectItem>
                                <SelectItem value="4">Task</SelectItem>
                                <SelectItem value="5">Note</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={activityForm.control}
                        name="title"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl>
                              <Input placeholder="Follow-up call" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={activityForm.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Activity details..."
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={activityForm.control}
                          name="contact_id"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Contact</FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value || ""}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select contact" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {contacts.map((contact) => (
                                    <SelectItem
                                      key={contact.id}
                                      value={contact.id}
                                    >
                                      {contact.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={activityForm.control}
                          name="deal_id"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Deal</FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value || ""}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select deal" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {deals.map((deal) => (
                                    <SelectItem key={deal.id} value={deal.id}>
                                      {deal.title}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={activityForm.control}
                        name="due_date"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Due Date</FormLabel>
                            <FormControl>
                              <Input type="date" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <DialogFooter>
                        <Button type="submit">Log Activity</Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="space-y-3 sm:space-y-4">
              {activities.map((activity) => {
                const Icon = getActivityIcon(activity.type);
                const contact = contacts.find(
                  (c) => c.id === activity.contact_id
                );
                const deal = deals.find((d) => d.id === activity.deal_id);
                return (
                  <Card key={activity.id}>
                    <CardContent className="flex flex-col sm:flex-row items-start gap-3 sm:gap-4 p-3 sm:p-4">
                      <div
                        className={cn(
                          "rounded-full p-2",
                          activity.completed
                            ? "bg-green-100"
                            : "bg-primary/10"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-5 w-5",
                            activity.completed
                              ? "text-green-600"
                              : "text-primary"
                          )}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row items-start sm:items-start justify-between gap-2">
                          <div className="flex-1">
                            <p className="font-medium text-sm sm:text-base">{activity.title}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs sm:text-sm text-muted-foreground">
                              <Badge variant="outline" className="text-xs">
                                {getActivityTypeName(activity.type)}
                              </Badge>
                              {contact && (
                                <span className="flex items-center gap-1">
                                  <Users className="h-3 w-3" />
                                  <span className="truncate max-w-[120px] sm:max-w-none">{contact.name}</span>
                                </span>
                              )}
                              {deal && (
                                <span className="flex items-center gap-1">
                                  <DollarSign className="h-3 w-3" />
                                  <span className="truncate max-w-[120px] sm:max-w-none">{deal.title}</span>
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 sm:gap-2 w-full sm:w-auto">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="flex-1 sm:flex-none text-xs sm:text-sm h-8 sm:h-9"
                              onClick={() => toggleActivityComplete(activity)}
                            >
                              {activity.completed ? "Undo" : "Complete"}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 sm:h-9 sm:w-9"
                              onClick={() => {
                                setDeletingItem({
                                  type: "activity",
                                  id: activity.id,
                                });
                                setDeleteDialogOpen(true);
                              }}
                            >
                              <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                            </Button>
                          </div>
                        </div>
                        {activity.description && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            {activity.description}
                          </p>
                        )}
                        <p className="mt-2 text-xs text-muted-foreground">
                          {formatDate(activity.create_time)}
                          {activity.completed && activity.completed_at && (
                            <span className="ml-2 text-green-600">
                              Completed {formatDate(activity.completed_at)}
                            </span>
                          )}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {activities.length === 0 && (
                <div className="text-center py-12">
                  <Activity className="mx-auto h-12 w-12 text-muted-foreground" />
                  <p className="mt-4 text-lg font-medium">No activities yet</p>
                  <p className="text-muted-foreground">
                    Log your first activity to get started
                  </p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Tasks Tab */}
          <TabsContent value="tasks">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold">Tasks</h2>
                <p className="text-sm text-muted-foreground">
                  {pendingTasks} pending tasks
                </p>
              </div>
              <Dialog open={taskDialogOpen} onOpenChange={setTaskDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full sm:w-auto">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Task
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Task</DialogTitle>
                    <DialogDescription>
                      Add a new task to your to-do list.
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...taskForm}>
                    <form
                      onSubmit={taskForm.handleSubmit(handleTaskSubmit)}
                      className="space-y-4"
                    >
                      <FormField
                        control={taskForm.control}
                        name="title"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Follow up with client"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={taskForm.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Task details..."
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={taskForm.control}
                          name="contact_id"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Contact</FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value || ""}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select contact" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {contacts.map((contact) => (
                                    <SelectItem
                                      key={contact.id}
                                      value={contact.id}
                                    >
                                      {contact.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={taskForm.control}
                          name="priority"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Priority</FormLabel>
                              <Select
                                onValueChange={(val) =>
                                  field.onChange(parseInt(val))
                                }
                                value={field.value?.toString()}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select priority" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="1">Low</SelectItem>
                                  <SelectItem value="2">Medium</SelectItem>
                                  <SelectItem value="3">High</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={taskForm.control}
                        name="due_date"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Due Date</FormLabel>
                            <FormControl>
                              <Input type="date" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <DialogFooter>
                        <Button type="submit">Create Task</Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-3 sm:gap-4 grid-cols-1 md:grid-cols-3">
              {/* Pending */}
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm sm:text-base">
                  <Clock className="h-4 w-4" />
                  Pending ({tasks.filter((t) => t.status === TaskStatus.Pending).length})
                </h3>
                <div className="space-y-2 sm:space-y-3">
                  {tasks
                    .filter((t) => t.status === TaskStatus.Pending)
                    .map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        contacts={contacts}
                        deals={deals}
                        onStatusChange={updateTaskStatus}
                        onDelete={() => {
                          setDeletingItem({ type: "task", id: task.id });
                          setDeleteDialogOpen(true);
                        }}
                      />
                    ))}
                </div>
              </div>

              {/* In Progress */}
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm sm:text-base">
                  <Activity className="h-4 w-4" />
                  In Progress ({tasks.filter((t) => t.status === TaskStatus.InProgress).length})
                </h3>
                <div className="space-y-2 sm:space-y-3">
                  {tasks
                    .filter((t) => t.status === TaskStatus.InProgress)
                    .map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        contacts={contacts}
                        deals={deals}
                        onStatusChange={updateTaskStatus}
                        onDelete={() => {
                          setDeletingItem({ type: "task", id: task.id });
                          setDeleteDialogOpen(true);
                        }}
                      />
                    ))}
                </div>
              </div>

              {/* Completed */}
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm sm:text-base">
                  <CheckSquare className="h-4 w-4" />
                  Completed ({tasks.filter((t) => t.status === TaskStatus.Completed).length})
                </h3>
                <div className="space-y-2 sm:space-y-3">
                  {tasks
                    .filter((t) => t.status === TaskStatus.Completed)
                    .slice(0, 5)
                    .map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        contacts={contacts}
                        deals={deals}
                        onStatusChange={updateTaskStatus}
                        onDelete={() => {
                          setDeletingItem({ type: "task", id: task.id });
                          setDeleteDialogOpen(true);
                        }}
                      />
                    ))}
                </div>
              </div>
            </div>

            {tasks.length === 0 && (
              <div className="text-center py-12">
                <CheckSquare className="mx-auto h-12 w-12 text-muted-foreground" />
                <p className="mt-4 text-lg font-medium">No tasks yet</p>
                <p className="text-muted-foreground">
                  Create your first task or let AI generate tasks for you
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete this{" "}
              {deletingItem?.type}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AI Insights Dialog */}
      <Dialog open={aiInsightsDialogOpen} onOpenChange={setAiInsightsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI Insights for {selectedContactForAI?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {aiLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap">
                {aiInsights}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setAiInsightsDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Email Draft Dialog */}
      <Dialog open={aiEmailDialogOpen} onOpenChange={setAiEmailDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              Email Draft for {selectedContactForAI?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {aiLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="space-y-4">
                <Textarea
                  value={aiEmailDraft}
                  onChange={(e) => setAiEmailDraft(e.target.value)}
                  className="min-h-[300px] font-mono text-sm"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAiEmailDialogOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                navigator.clipboard.writeText(aiEmailDraft);
                toast.success("Email copied to clipboard");
              }}
            >
              Copy to Clipboard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Task Card Component
function TaskCard({
  task,
  contacts,
  deals,
  onStatusChange,
  onDelete,
}: {
  task: TaskModel;
  contacts: ContactModel[];
  deals: DealModel[];
  onStatusChange: (task: TaskModel, status: TaskStatus) => void;
  onDelete: () => void;
}) {
  const contact = contacts.find((c) => c.id === task.contact_id);
  const deal = deals.find((d) => d.id === task.deal_id);

  return (
    <Card>
      <CardContent className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm truncate">{task.title}</p>
            {contact && (
              <p className="text-xs text-muted-foreground truncate">
                {contact.name}
              </p>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6">
                <MoreHorizontal className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {task.status !== TaskStatus.Pending && (
                <DropdownMenuItem
                  onClick={() => onStatusChange(task, TaskStatus.Pending)}
                >
                  Move to Pending
                </DropdownMenuItem>
              )}
              {task.status !== TaskStatus.InProgress && (
                <DropdownMenuItem
                  onClick={() => onStatusChange(task, TaskStatus.InProgress)}
                >
                  Move to In Progress
                </DropdownMenuItem>
              )}
              {task.status !== TaskStatus.Completed && (
                <DropdownMenuItem
                  onClick={() => onStatusChange(task, TaskStatus.Completed)}
                >
                  Mark Complete
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className="text-destructive" onClick={onDelete}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Badge className={cn("text-xs", getPriorityColor(task.priority))}>
            {getPriorityName(task.priority)}
          </Badge>
          {task.is_ai_generated && (
            <Badge variant="outline" className="text-xs">
              <Sparkles className="mr-1 h-3 w-3" />
              AI
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
