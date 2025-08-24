import { Horse } from "lucide-react";

export default function KeibaAceLogo() {
  return (
    <div className="flex items-center gap-3">
      <div className="bg-primary p-3 rounded-full">
        <Horse className="h-8 w-8 text-primary-foreground" />
      </div>
      <h1 className="text-4xl font-bold font-headline tracking-tight">
        Keiba Ace
      </h1>
    </div>
  );
}
