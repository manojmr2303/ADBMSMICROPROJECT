import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Settings as SettingsIcon, Database, Bell, User, Shield, Palette, ToggleLeft, ToggleRight } from 'lucide-react';

export default function Settings() {
  const [settings, setSettings] = useState({
    demoMode: true,
    autoReplication: true,
    notifications: true,
    darkMode: false
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Settings</h1>
        <p className="text-gray-600 mt-1">Configure application settings</p>
      </div>

      {/* Application Mode */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="w-5 h-5" />
            Application Mode
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div>
              <p className="font-medium text-navy">Demo Mode</p>
              <p className="text-sm text-gray-600">Use sample data for demonstration</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={settings.demoMode ? 'success' : 'default'}>
                {settings.demoMode ? 'Active' : 'Inactive'}
              </Badge>
              <button
                onClick={() => setSettings({ ...settings, demoMode: !settings.demoMode })}
                className="p-2 hover:bg-blue-100 rounded-lg"
              >
                {settings.demoMode ? (
                  <ToggleRight className="w-6 h-6 text-blue-600" />
                ) : (
                  <ToggleLeft className="w-6 h-6 text-gray-400" />
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-navy">Live Database Mode</p>
              <p className="text-sm text-gray-600">Connect to actual Oracle databases</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={!settings.demoMode ? 'success' : 'default'}>
                {!settings.demoMode ? 'Active' : 'Inactive'}
              </Badge>
              <button
                onClick={() => setSettings({ ...settings, demoMode: !settings.demoMode })}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                {!settings.demoMode ? (
                  <ToggleRight className="w-6 h-6 text-green-600" />
                ) : (
                  <ToggleLeft className="w-6 h-6 text-gray-400" />
                )}
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Database Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="w-5 h-5" />
            Database Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Central Database Host</label>
            <Input placeholder="localhost" defaultValue="localhost" />
          </div>
          <div>
            <label className="text-sm font-medium">Central Database Port</label>
            <Input placeholder="1521" defaultValue="1521" />
          </div>
          <div>
            <label className="text-sm font-medium">Central Database SID</label>
            <Input placeholder="XE" defaultValue="XE" />
          </div>
          <div>
            <label className="text-sm font-medium">Central Database User</label>
            <Input placeholder="Username" />
          </div>
          <div>
            <label className="text-sm font-medium">Central Database Password</label>
            <Input type="password" placeholder="Password" />
          </div>
          <Button>Test Connection</Button>
        </CardContent>
      </Card>

      {/* Replication Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SettingsIcon className="w-5 h-5" />
            Replication Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-navy">Auto Replication</p>
              <p className="text-sm text-gray-600">Automatically replicate medicine changes</p>
            </div>
            <button
              onClick={() => setSettings({ ...settings, autoReplication: !settings.autoReplication })}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              {settings.autoReplication ? (
                <ToggleRight className="w-6 h-6 text-green-600" />
              ) : (
                <ToggleLeft className="w-6 h-6 text-gray-400" />
              )}
            </button>
          </div>
          <div>
            <label className="text-sm font-medium">Replication Interval (minutes)</label>
            <Input type="number" defaultValue="5" />
          </div>
        </CardContent>
      </Card>

      {/* Notification Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Notification Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-navy">Enable Notifications</p>
              <p className="text-sm text-gray-600">Receive system notifications</p>
            </div>
            <button
              onClick={() => setSettings({ ...settings, notifications: !settings.notifications })}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              {settings.notifications ? (
                <ToggleRight className="w-6 h-6 text-green-600" />
              ) : (
                <ToggleLeft className="w-6 h-6 text-gray-400" />
              )}
            </button>
          </div>
          <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-navy">Low Stock Alerts</p>
              <p className="text-sm text-gray-600">Alert when stock is below reorder level</p>
            </div>
            <button className="p-2 hover:bg-gray-100 rounded-lg">
              <ToggleRight className="w-6 h-6 text-green-600" />
            </button>
          </div>
          <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-navy">Replication Failure Alerts</p>
              <p className="text-sm text-gray-600">Alert when replication fails</p>
            </div>
            <button className="p-2 hover:bg-gray-100 rounded-lg">
              <ToggleRight className="w-6 h-6 text-green-600" />
            </button>
          </div>
        </CardContent>
      </Card>

      {/* User Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            User Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Display Name</label>
            <Input defaultValue="Admin User" />
          </div>
          <div>
            <label className="text-sm font-medium">Email</label>
            <Input defaultValue="admin@medibranch.com" />
          </div>
          <Button>Update Profile</Button>
        </CardContent>
      </Card>

      {/* Security Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Security Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Current Password</label>
            <Input type="password" placeholder="Current password" />
          </div>
          <div>
            <label className="text-sm font-medium">New Password</label>
            <Input type="password" placeholder="New password" />
          </div>
          <div>
            <label className="text-sm font-medium">Confirm New Password</label>
            <Input type="password" placeholder="Confirm password" />
          </div>
          <Button>Change Password</Button>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5" />
            Appearance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-navy">Dark Mode</p>
              <p className="text-sm text-gray-600">Enable dark theme</p>
            </div>
            <button
              onClick={() => setSettings({ ...settings, darkMode: !settings.darkMode })}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              {settings.darkMode ? (
                <ToggleRight className="w-6 h-6 text-gray-600" />
              ) : (
                <ToggleLeft className="w-6 h-6 text-gray-400" />
              )}
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end gap-4">
        <Button variant="secondary">Reset to Defaults</Button>
        <Button>Save All Settings</Button>
      </div>
    </div>
  );
}
