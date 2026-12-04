import React, { useEffect } from "react";
import { View, Pressable, ActivityIndicator, AppState } from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  House,
  GraduationCap,
  BookOpen,
  ClipboardList,
  ChartNoAxesColumn,
  UserRound,
  Settings2,
} from "lucide-react-native";
import { Provider, useBonjour } from "./src/state";
import { AuthProvider, useAuth } from "./src/auth/AuthProvider";
import { CloudProvider } from "./src/cloud/CloudProvider";
import { Home, Practice, Progress, Sample } from "./src/features/samples";
import {
  Learn,
  ModuleScreen,
  ModulePractice,
  QuizScreen,
} from "./src/features/learning";
import { TaskScreen } from "./src/features/tasks";
import { Exams, MockScreen } from "./src/features/mocks";
import {
  Account,
  DeleteAccount,
  StudyPlan,
  Settings,
} from "./src/features/account";
import { stopSpeech } from "./src/services/speech";
import { T, Button, c, s } from "./src/ui/theme";
const Stack = createNativeStackNavigator(),
  Tabs = createBottomTabNavigator();
const Detail = createNativeStackNavigator();
const tabEntries: any[] = [
  [Home, "Home", House],
  [Learn, "Learn", GraduationCap],
  [Practice, "Practice", BookOpen],
  [Exams, "Exams", ClipboardList],
  [Progress, "Progress", ChartNoAxesColumn],
];
function HeaderActions({ navigation }: any) {
  return (
    <View style={s.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="My study plan and settings"
        onPress={() => navigation.navigate("Settings")}
        style={{ padding: 12 }}
      >
        <Settings2 size={23} color={c.green} accessible={false} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Account"
        onPress={() => navigation.navigate("Account")}
        style={{ padding: 12 }}
      >
        <UserRound size={23} color={c.green} accessible={false} />
      </Pressable>
    </View>
  );
}
function TabStack({ route }: any) {
  const component = tabEntries.find((x) => x[1] === route.name)[0];
  return (
    <Detail.Navigator
      screenOptions={{
        headerTintColor: c.green,
        headerStyle: { backgroundColor: c.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: "Manrope_700Bold" },
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Detail.Screen
        name={route.name + "Root"}
        component={component}
        options={({ navigation }) => ({
          headerTitle: () => (
            <T
              style={{
                fontFamily: "Manrope_800ExtraBold",
                fontSize: 29,
                letterSpacing: -1.6,
                lineHeight: 38,
              }}
            >
              bonjour<T style={{ color: c.dot, fontSize: 29 }}>.</T>
            </T>
          ),
          headerRight: () => <HeaderActions navigation={navigation} />,
        })}
      />
      <Detail.Screen
        name="Module"
        component={ModuleScreen}
        options={{ title: "Learn" }}
      />
      <Detail.Screen
        name="ModulePractice"
        component={ModulePractice}
        options={{ title: "Module practice" }}
      />
      <Detail.Screen
        name="Quiz"
        component={QuizScreen}
        options={{ title: "Module quiz" }}
      />
      <Detail.Screen
        name="Task"
        component={TaskScreen}
        options={{ title: "Write it. Say it." }}
      />
      <Detail.Screen
        name="Mock"
        component={MockScreen}
        options={{ title: "Timed mock" }}
      />
      <Detail.Screen
        name="Sample"
        component={Sample}
        options={({ route }: any) => ({
          title: route.params.skill + " sample",
        })}
      />
    </Detail.Navigator>
  );
}
function TabScreens() {
  return (
    <Tabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.green,
        tabBarInactiveTintColor: c.inactive,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.navBorder,
        },
        tabBarLabelStyle: { fontFamily: "DMSans_700Bold", fontSize: 12 },
        tabBarHideOnKeyboard: true,
      }}
    >
      {tabEntries.map(([, name, Icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          component={TabStack}
          options={{
            tabBarIcon: ({ focused, color }) => (
              <View
                style={{
                  backgroundColor: focused ? c.selected : "transparent",
                  width: 56,
                  height: 30,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon
                  color={color}
                  size={23}
                  strokeWidth={1.8}
                  accessible={false}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs.Navigator>
  );
}
function Welcome(props: any) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.onboard }}>
      <StudyPlan {...props} />
    </SafeAreaView>
  );
}
function Root() {
  const local = useBonjour(),
    auth = useAuth();
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") stopSpeech();
    });
    return () => sub.remove();
  }, []);
  if (!local.ready || !auth.ready)
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}
      >
        <ActivityIndicator color={c.green} />
      </SafeAreaView>
    );
  const welcome =
    !auth.session && !local.state.profile && !local.state.onboardingDismissed;
  return (
    <View style={{ flex: 1 }}>
      {local.error && (
        <SafeAreaView
          edges={["top"]}
          style={{ backgroundColor: c.wrong, padding: 12 }}
        >
          <T accessibilityRole="alert">{local.error}</T>
          <Button title="Retry device save" onPress={local.retry} />
        </SafeAreaView>
      )}
      <NavigationContainer
        theme={{
          ...DefaultTheme,
          colors: {
            ...DefaultTheme.colors,
            background: c.bg,
            card: c.surface,
            text: c.ink,
            primary: c.green,
            border: c.border,
          },
        }}
      >
        <Stack.Navigator
          key={
            (auth.session?.user.id ?? "guest") +
            (auth.recovery ? "-recovery" : "")
          }
          screenOptions={{
            headerTintColor: c.green,
            headerStyle: { backgroundColor: c.bg },
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: "Manrope_700Bold" },
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          {welcome ? (
            <Stack.Screen
              name="Welcome"
              component={Welcome}
              options={{ headerShown: false }}
            />
          ) : auth.recovery ? (
            <Stack.Screen
              name="Recovery"
              component={Account}
              options={{ title: "Reset password" }}
            />
          ) : (
            <>
              <Stack.Screen
                name="Tabs"
                component={TabScreens}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="Module"
                component={ModuleScreen}
                options={{ title: "Learn" }}
              />
              <Stack.Screen
                name="ModulePractice"
                component={ModulePractice}
                options={{ title: "Module practice" }}
              />
              <Stack.Screen
                name="Quiz"
                component={QuizScreen}
                options={{ title: "Module quiz" }}
              />
              <Stack.Screen
                name="Task"
                component={TaskScreen}
                options={{ title: "Write it. Say it." }}
              />
              <Stack.Screen
                name="Mock"
                component={MockScreen}
                options={{ title: "Timed mock" }}
              />
              <Stack.Screen
                name="Sample"
                component={Sample}
                options={({ route }: any) => ({
                  title: route.params.skill + " sample",
                })}
              />
              <Stack.Screen
                name="Account"
                component={Account}
                options={{ title: "Account" }}
              />
              <Stack.Screen
                name="DeleteAccount"
                component={DeleteAccount}
                options={{ title: "Delete account" }}
              />
              <Stack.Screen
                name="StudyPlan"
                component={StudyPlan}
                options={{ title: "My study plan" }}
              />
              <Stack.Screen
                name="Settings"
                component={Settings}
                options={{ title: "Settings" }}
              />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}
export default function App() {
  const [fonts, error] = useFonts({
    Manrope_700Bold: require("./assets/fonts/Manrope_700Bold.ttf"),
    Manrope_800ExtraBold: require("./assets/fonts/Manrope_800ExtraBold.ttf"),
    DMSans_400Regular: require("./assets/fonts/DMSans_400Regular.ttf"),
    DMSans_700Bold: require("./assets/fonts/DMSans_700Bold.ttf"),
  });
  if (!fonts && !error)
    return (
      <View
        style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}
      >
        <ActivityIndicator color={c.green} />
      </View>
    );
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <Provider>
          <CloudProvider>
            <Root />
          </CloudProvider>
        </Provider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
