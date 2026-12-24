import type { Note } from "@practice-roll/domain";
import { DateTime } from "effect";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth";
import { m } from "@/paraglide/messages";

export default function Home() {
  const session = authClient.useSession();
  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1 p-6"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {session.isPending ? (
          <Text className="text-muted-foreground">…</Text>
        ) : session.data ? (
          <Notes name={session.data.user.name} />
        ) : (
          <AuthForm />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setPending(true);
    setError(null);
    const result =
      mode === "sign-in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name });
    setPending(false);
    if (result.error) setError(result.error.message ?? result.error.statusText);
  };

  return (
    <View className="flex-1 justify-center gap-4">
      <Text variant="h3">{mode === "sign-in" ? m.sign_in() : m.sign_up()}</Text>
      {mode === "sign-up" && (
        <View className="gap-2">
          <Label nativeID="name">{m.name()}</Label>
          <Input aria-labelledby="name" value={name} onChangeText={setName} autoComplete="name" />
        </View>
      )}
      <View className="gap-2">
        <Label nativeID="email">{m.email()}</Label>
        <Input
          aria-labelledby="email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
      </View>
      <View className="gap-2">
        <Label nativeID="password">{m.password()}</Label>
        <Input
          aria-labelledby="password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />
      </View>
      {error && <Text className="text-destructive">{error}</Text>}
      <Button onPress={submit} disabled={pending}>
        <Text>{mode === "sign-in" ? m.sign_in() : m.sign_up()}</Text>
      </Button>
      <Button variant="link" onPress={() => setMode(mode === "sign-in" ? "sign-up" : "sign-in")}>
        <Text>{mode === "sign-in" ? m.sign_up() : m.sign_in()}</Text>
      </Button>
    </View>
  );
}

function Notes({ name }: { name: string }) {
  const [notes, setNotes] = useState<ReadonlyArray<Note>>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api((client) => client.notes.list()).then(
      (list) => active && setNotes(list),
      (e: unknown) => active && setError(String(e)),
    );
    return () => {
      active = false;
    };
  }, []);

  const add = async () => {
    try {
      const note = await api((client) => client.notes.create({ payload: { body } }));
      setBody("");
      setNotes((current) => [note, ...current]);
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <View className="flex-1 gap-4">
      <View className="flex-row items-center justify-between">
        <Text variant="h4">{m.greeting({ name })}</Text>
        <Button variant="outline" size="sm" onPress={() => authClient.signOut()}>
          <Text>{m.sign_out()}</Text>
        </Button>
      </View>
      <View className="flex-row gap-2">
        <Input
          className="flex-1"
          value={body}
          onChangeText={setBody}
          placeholder={m.note_placeholder()}
        />
        <Button onPress={add} disabled={body.trim().length === 0}>
          <Text>{m.add_note()}</Text>
        </Button>
      </View>
      {error && <Text className="text-destructive">{error}</Text>}
      <FlatList
        data={notes}
        keyExtractor={(note) => note.id}
        contentContainerClassName="gap-2"
        ListEmptyComponent={<Text className="text-muted-foreground">{m.notes_empty()}</Text>}
        renderItem={({ item }) => (
          <View className="rounded-lg border border-border p-3">
            <Text>{item.body}</Text>
            <Text variant="muted">{DateTime.toDate(item.createdAt).toLocaleString()}</Text>
          </View>
        )}
      />
    </View>
  );
}
