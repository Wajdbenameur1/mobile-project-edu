// AppNavigator.jsx
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import { useAuthStore } from '../store/authStore';

// Auth screens
import LoginScreen from '../screens/LoginScreen';

// Parent screens
import HomeworkListScreen from '../screens/parent/HomeworkListScreen';
import HomeworkDetailScreen from '../screens/parent/HomeworkDetailScreen';
import VideoLibraryScreen from '../screens/parent/VideoLibraryScreen';
import VideoPlayerScreen from '../screens/parent/VideoPlayerScreen';
import ChildPhotosScreen from '../screens/parent/ChildPhotosScreen';
import ReportsScreen from '../screens/parent/ReportsScreen';
import ReportDetailScreen from '../screens/parent/ReportDetailScreen';   // ← Une seule fois

// Shared screens
import ConversationsScreen from '../screens/shared/ConversationsScreen';
import ChatScreen from '../screens/shared/ChatScreen';
import ProfileScreen from '../screens/shared/ProfileScreen';
import NewConversationScreen from '../screens/shared/Newconversationscreen';

// Admin/Teacher screens
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import TeacherDashboardScreen from '../screens/admin/TeacherDashboardScreen';
import StudentsScreen from '../screens/admin/StudentsScreen';
import StudentDetailScreen from '../screens/admin/StudentDetailScreen';
import HomeworkManageScreen from '../screens/admin/HomeworkManageScreen';
import CreateHomeworkScreen from '../screens/admin/CreateHomeworkScreen';
import UploadPhotoScreen from '../screens/admin/UploadPhotoScreen';
import UploadVideoScreen from '../screens/admin/UploadVideoScreen';
import CreateReportScreen from '../screens/admin/CreateReportScreen';
import EditReportScreen from '../screens/admin/EditReportScreen';
import HomeworkReviewScreen from '../screens/admin/HomeworkReviewScreen';
import NotificationsScreen from '../screens/shared/NotificationsScreen';

// Superadmin screens
import AdminUsersScreen from '../screens/admin/Adminusersscreen';
import AddUserScreen from '../screens/admin/Adduserscreen';
import AssignStudentScreen from '../screens/admin/Assignstudentscreen';
import AssignStudentToTeacherScreen from '../screens/admin/AssignStudentToTeacherScreen';
import EmailTeacherScreen from '../screens/student/EmailTeacherScreen';

// Nouveau écran que tu viens de créer
import ReportsListScreen from '../screens/admin/ReportsListScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const COLORS = { active: '#6C63FF', inactive: '#999' };

function tabIcon(name) {
  return ({ focused, color }) => (
    <Ionicons name={focused ? name : `${name}-outline`} size={24} color={color} />
  );
}

// ─── Tabs Parents ────────────────────────────────────────────
function ParentTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, tabBarActiveTintColor: COLORS.active, tabBarInactiveTintColor: COLORS.inactive }}
    >
      <Tab.Screen name="Homework"  component={HomeworkListStack}  options={{ tabBarIcon: tabIcon('book'),        title: 'Homework'  }} />
      <Tab.Screen name="Reports"   component={ReportStack}        options={{ tabBarIcon: tabIcon('bar-chart'),   title: 'Reports'   }} />
      <Tab.Screen name="Messages"  component={ParentChatStack}    options={{ tabBarIcon: tabIcon('chatbubbles'), title: 'Messages'  }} />
      <Tab.Screen name="Photos"    component={ChildPhotosScreen}  options={{ tabBarIcon: tabIcon('images'),      title: 'Photos'    }} />
      <Tab.Screen name="Profile"   component={ProfileScreen}      options={{ tabBarIcon: tabIcon('person'),      title: 'Profile'   }} />
    </Tab.Navigator>
  );
}

// ─── Tabs Admin ───────────────────────────────────────────────
function AdminTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, tabBarActiveTintColor: COLORS.active, tabBarInactiveTintColor: COLORS.inactive }}
    >
      <Tab.Screen name="Dashboard" component={AdminDashboardScreen} options={{ tabBarIcon: tabIcon('grid'),        title: 'Dashboard' }} />
      <Tab.Screen name="Students"  component={StudentsStack}        options={{ tabBarIcon: tabIcon('people'),      title: 'Students'  }} />
      <Tab.Screen name="Homework"  component={HomeworkAdminStack}   options={{ tabBarIcon: tabIcon('book'),        title: 'Homework'  }} />
      <Tab.Screen name="Videos"    component={VideoAdminStack}      options={{ tabBarIcon: tabIcon('play-circle'), title: 'Videos'    }} />
      <Tab.Screen name="Messages"  component={ChatStack}            options={{ tabBarIcon: tabIcon('chatbubbles'), title: 'Messages'  }} />
      <Tab.Screen name="Profile"   component={ProfileScreen}        options={{ tabBarIcon: tabIcon('person'),      title: 'Profile'   }} />
    </Tab.Navigator>
  );
}

// ─── Tabs Teacher ─────────────────────────────────────────────
function TeacherTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, tabBarActiveTintColor: COLORS.active, tabBarInactiveTintColor: COLORS.inactive }}
    >
      <Tab.Screen name="Dashboard" component={TeacherDashboardScreen} options={{ tabBarIcon: tabIcon('grid'),        title: 'Dashboard'   }} />
      <Tab.Screen name="Students"  component={TeacherStudentsStack}   options={{ tabBarIcon: tabIcon('people'),      title: 'My Students' }} />
      <Tab.Screen name="Homework"  component={HomeworkAdminStack}     options={{ tabBarIcon: tabIcon('book'),        title: 'Homework'    }} />
      <Tab.Screen name="Videos"    component={VideoAdminStack}        options={{ tabBarIcon: tabIcon('play-circle'), title: 'Videos'      }} />
      <Tab.Screen name="Messages"  component={ChatStack}              options={{ tabBarIcon: tabIcon('chatbubbles'), title: 'Messages'    }} />
      <Tab.Screen name="Profile"   component={ProfileScreen}          options={{ tabBarIcon: tabIcon('person'),      title: 'Profile'     }} />
    </Tab.Navigator>
  );
}

// ─── Tabs Student ─────────────────────────────────────────────
function StudentTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, tabBarActiveTintColor: COLORS.active, tabBarInactiveTintColor: COLORS.inactive }}
    >
      <Tab.Screen name="Homework"      component={StudentHomeworkStack}  options={{ tabBarIcon: tabIcon('book'),          title: 'Homework'       }} />
      <Tab.Screen name="Videos"        component={StudentVideoStack}     options={{ tabBarIcon: tabIcon('play-circle'),   title: 'Videos'         }} />
      <Tab.Screen name="Reports"       component={StudentReportStack}    options={{ tabBarIcon: tabIcon('bar-chart'),     title: 'Reports'        }} />
      <Tab.Screen name="Notifications" component={NotificationsScreen}   options={{ tabBarIcon: tabIcon('notifications'), title: 'Notifications'  }} />
      <Tab.Screen name="Messages"      component={StudentChatStack}      options={{ tabBarIcon: tabIcon('chatbubbles'),   title: 'Messages'       }} />
      <Tab.Screen name="Profile"       component={ProfileScreen}         options={{ tabBarIcon: tabIcon('person'),        title: 'Profile'        }} />
    </Tab.Navigator>
  );
}

// ─── Tabs Superadmin ─────────────────────────────────────────
function SuperAdminTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, tabBarActiveTintColor: COLORS.active, tabBarInactiveTintColor: COLORS.inactive }}
    >
      <Tab.Screen name="Users"     component={UsersStack}              options={{ tabBarIcon: tabIcon('people'),      title: 'Users'    }} />
      <Tab.Screen name="Homework"  component={HomeworkReadOnlyStack}   options={{ tabBarIcon: tabIcon('book'),        title: 'Homework' }} />
      <Tab.Screen name="Messages"  component={SuperAdminChatStack}     options={{ tabBarIcon: tabIcon('chatbubbles'), title: 'Messages' }} />
      <Tab.Screen name="Profile"   component={ProfileScreen}           options={{ tabBarIcon: tabIcon('person'),      title: 'Profile'  }} />
    </Tab.Navigator>
  );
}

// ─── Stacks Student ───────────────────────────────────────────
function StudentHomeworkStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="HomeworkList"   component={HomeworkListScreen}   options={{ title: 'My Homework' }} />
      <Stack.Screen name="HomeworkDetail" component={HomeworkDetailScreen} options={{ title: 'Homework' }} />
    </Stack.Navigator>
  );
}

function StudentVideoStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="VideoLibrary" component={VideoLibraryScreen} options={{ title: 'Videos' }} />
      <Stack.Screen name="VideoPlayer"  component={VideoPlayerScreen}  options={{ title: 'Player' }} />
    </Stack.Navigator>
  );
}

function StudentReportStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Reports"      component={ReportsScreen}      options={{ title: 'My Reports' }} />
      <Stack.Screen name="ReportDetail" component={ReportDetailScreen} options={{ title: 'Report' }} />
    </Stack.Navigator>
  );
}

function StudentChatStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Conversations"   component={ConversationsScreen}   options={{ title: 'Messages' }} />
      <Stack.Screen name="Chat"            component={ChatScreen}            options={{ title: '' }} />
      <Stack.Screen name="NewConversation" component={NewConversationScreen} options={{ title: 'New Conversation' }} />
      <Stack.Screen name="EmailTeacher"    component={EmailTeacherScreen}    options={{ title: 'Email Teacher' }} />
    </Stack.Navigator>
  );
}

// ─── Stacks ───────────────────────────────────────────────────
function HomeworkListStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="HomeworkList"   component={HomeworkListScreen}   options={{ title: 'Homework' }} />
      <Stack.Screen name="HomeworkDetail" component={HomeworkDetailScreen} options={{ title: 'Homework Detail' }} />
    </Stack.Navigator>
  );
}

// Chat parent — filter teachers and admins only
function ParentChatStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Conversations"   component={ConversationsScreen}   options={{ title: 'Messages' }} />
      <Stack.Screen name="Chat"            component={ChatScreen}            options={{ title: '' }} />
      <Stack.Screen name="NewConversation" component={NewConversationScreen} options={{ title: 'New Conversation' }}
        initialParams={{ allowedRoles: ['teacher', 'admin', 'superadmin'] }}
      />
    </Stack.Navigator>
  );
}

function VideoStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="VideoLibrary" component={VideoLibraryScreen} options={{ title: 'Videos' }} />
      <Stack.Screen name="VideoPlayer"  component={VideoPlayerScreen}  options={{ title: 'Player' }} />
    </Stack.Navigator>
  );
}

function VideoAdminStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="VideoLibrary"
        component={VideoLibraryScreen}
        options={({ navigation }) => ({
          title: 'Videos',
          headerRight: () => (
            <Ionicons
              name="cloud-upload-outline"
              size={24}
              color={COLORS.active}
              style={{ marginRight: 4 }}
              onPress={() => navigation.navigate('UploadVideo')}
            />
          ),
        })}
      />
      <Stack.Screen name="VideoPlayer" component={VideoPlayerScreen} options={{ title: 'Player' }} />
      <Stack.Screen name="UploadVideo" component={UploadVideoScreen} options={{ title: 'Upload Video' }} />
    </Stack.Navigator>
  );
}

function ReportStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Reports"      component={ReportsScreen}      options={{ title: 'Reports' }} />
      <Stack.Screen name="ReportDetail" component={ReportDetailScreen} options={{ title: 'Report' }} />
    </Stack.Navigator>
  );
}

function ChatStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Conversations"   component={ConversationsScreen}   options={{ title: 'Messages' }} />
      <Stack.Screen name="Chat"            component={ChatScreen}            options={{ title: '' }} />
      <Stack.Screen name="NewConversation" component={NewConversationScreen} options={{ title: 'New Conversation' }} />
    </Stack.Navigator>
  );
}

// Students stack for teacher (their students + reports + contact parent)
function TeacherStudentsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Students"      component={StudentsScreen}      options={{ title: 'My Students' }} />
      <Stack.Screen name="StudentDetail" component={StudentDetailScreen} options={{ title: 'Student Detail' }} />
      <Stack.Screen name="UploadPhoto"   component={UploadPhotoScreen}   options={{ title: 'Send Photo' }} />
      <Stack.Screen name="CreateReport"  component={CreateReportScreen}  options={{ title: 'Create Report' }} />
      <Stack.Screen name="ReportsList"   component={ReportsListScreen}   options={{ title: "Student Reports" }} />
      <Stack.Screen name="ReportDetail"  component={ReportDetailScreen}  options={{ title: 'Report' }} />
      <Stack.Screen name="EditReport"    component={EditReportScreen}    options={{ title: 'Edit Report' }} />
    </Stack.Navigator>
  );
}

function StudentsStack() {  return (
    <Stack.Navigator>
      <Stack.Screen name="Students"       component={StudentsScreen}       options={{ title: 'Students' }} />
      <Stack.Screen name="StudentDetail"  component={StudentDetailScreen}  options={{ title: 'Student Detail' }} />
      <Stack.Screen name="UploadPhoto"    component={UploadPhotoScreen}    options={{ title: 'Send Photo' }} />
      <Stack.Screen name="CreateReport"   component={CreateReportScreen}   options={{ title: 'Create Report' }} />
      
      <Stack.Screen 
        name="ReportsList" 
        component={ReportsListScreen} 
        options={{ title: "Student Reports" }} 
      />
      
      <Stack.Screen name="ReportDetail"   component={ReportDetailScreen}   options={{ title: 'Report' }} />
      <Stack.Screen name="AssignStudent"  component={AssignStudentScreen}  options={({ route }) => ({
        title: `Assign Students — ${route.params?.parent?.name || ''}`,
      })} />
    </Stack.Navigator>
  );
}

function HomeworkAdminStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="HomeworkManage"  component={HomeworkManageScreen}  options={{ title: 'Homework' }} />
      <Stack.Screen name="CreateHomework"  component={CreateHomeworkScreen}  options={{ title: 'New Homework' }} />
      <Stack.Screen name="HomeworkDetail"  component={HomeworkDetailScreen}  options={{ title: 'Detail' }} />
      <Stack.Screen name="HomeworkReview"  component={HomeworkReviewScreen}  options={{ title: 'Review' }} />
    </Stack.Navigator>
  );
}

// Read-only homework stack for superadmin
function HomeworkReadOnlyStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="HomeworkList"   component={HomeworkListScreen}   options={{ title: 'Homework' }} />
      <Stack.Screen name="HomeworkDetail" component={HomeworkDetailScreen} options={{ title: 'Homework Detail' }} />
    </Stack.Navigator>
  );
}

// SuperAdmin chat stack — NewConversation excludes students
function SuperAdminChatStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Conversations"   component={ConversationsScreen}   options={{ title: 'Messages' }} />
      <Stack.Screen name="Chat"            component={ChatScreen}            options={{ title: '' }} />
      <Stack.Screen name="NewConversation" component={NewConversationScreen} options={{ title: 'New Conversation' }}
        initialParams={{ excludeRole: 'student' }}
      />
    </Stack.Navigator>
  );
}

function UsersStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: 'Users' }} />
      <Stack.Screen name="AddUser"    component={AddUserScreen}    options={({ route }) => ({
        title: route.params?.editUser ? "Edit User" : 'New User',
      })} />
      <Stack.Screen name="AssignStudent" component={AssignStudentScreen} options={({ route }) => ({
        title: `Assign Students — ${route.params?.parent?.name || ''}`,
      })} />
      <Stack.Screen name="AssignStudentToTeacher" component={AssignStudentToTeacherScreen} options={({ route }) => ({
        title: `Assign Students — ${route.params?.teacher?.name || ''}`,
      })} />
    </Stack.Navigator>
  );
}

// ─── Navigator principal ──────────────────────────────────────
export default function AppNavigator() {
  const { user, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : user.role === 'parent' ? (
          <Stack.Screen name="ParentApp" component={ParentTabs} />
        ) : user.role === 'student' ? (
          <Stack.Screen name="StudentApp" component={StudentTabs} />
        ) : user.role === 'superadmin' ? (
          <Stack.Screen name="SuperAdminApp" component={SuperAdminTabs} />
        ) : user.role === 'teacher' ? (
          <Stack.Screen name="TeacherApp" component={TeacherTabs} />
        ) : (
          <Stack.Screen name="AdminApp" component={AdminTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}