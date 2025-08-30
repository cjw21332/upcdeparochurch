import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserCheck, 
  UserPlus, 
  Heart, 
  Search, 
  Filter, 
  Download, 
  Plus, 
  Edit, 
  Trash2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Wifi,
  WifiOff,
  AlertCircle
} from 'lucide-react';
import { apiService } from '../services/api';
import PasswordModal from './PasswordModal';
import AddFormModal from './AddFormModal';
import EditFormModal from './EditFormModal';
import DeleteModal from './DeleteModal';
import PrayerRequestModal from './PrayerRequestModal';
import AdminSuccessModal, { SuccessType } from './AdminSuccessModal';

interface FormSubmission {
  id: string;
  name: string;
  surname: string;
  firstName: string;
  middleName: string;
  suffix: string;
  phone: string;
  email: string;
  address: string;
  attendeesStatus: '1st Time Guest' | 'Regular Attender';
  birthdate: string;
  dateOfBaptism?: string;
  dateOfSubmission: string;
  infoRequested: string[];
  department?: string;
  prayerRequest: string;
  submittedAt?: string;
}

interface Stats {
  totalSubmissions: number;
  firstTimeGuests: number;
  regularAttenders: number;
  prayerRequests: number;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

const AdminDashboard: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalSubmissions: 0,
    firstTimeGuests: 0,
    regularAttenders: 0,
    prayerRequests: 0,
  });
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All Department');
  const [sortBy, setSortBy] = useState('submittedAt:desc');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingSubmission, setEditingSubmission] = useState<FormSubmission | null>(null);
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [selectedPrayerRequest, setSelectedPrayerRequest] = useState({ text: '', userName: '' });
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successType, setSuccessType] = useState<SuccessType>('add');
  const [successCount, setSuccessCount] = useState(1);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking');

  // Check backend connection status
  const checkConnection = async () => {
    setConnectionStatus('checking');
    try {
      const response = await apiService.healthCheck();
      if (response.status === 'success' && response.mongodb_connected) {
        setConnectionStatus('connected');
      } else {
        setConnectionStatus('disconnected');
      }
    } catch (error) {
      setConnectionStatus('disconnected');
    }
  };

  // Load data
  const loadData = async () => {
    setLoading(true);
    try {
      // Load submissions with filters
      const submissionsResponse = await apiService.getSubmissions({
        page: pagination.page,
        limit: pagination.limit,
        search: searchTerm,
        attendeesStatus: statusFilter === 'All' ? '' : statusFilter,
        department: departmentFilter === 'All Department' ? '' : departmentFilter,
      });

      if (submissionsResponse.status === 'success') {
        setSubmissions(submissionsResponse.data || []);
        if (submissionsResponse.pagination) {
          setPagination(submissionsResponse.pagination);
        }
      }

      // Load stats
      const statsResponse = await apiService.getStats();
      if (statsResponse.status === 'success') {
        setStats(statsResponse.data);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Initial load and connection check
  useEffect(() => {
    if (isAuthenticated) {
      checkConnection();
      loadData();
    }
  }, [isAuthenticated, pagination.page, searchTerm, statusFilter, departmentFilter, sortBy]);

  // Periodic connection check
  useEffect(() => {
    if (isAuthenticated) {
      const interval = setInterval(checkConnection, 30000); // Check every 30 seconds
      return () => clearInterval(interval);
    }
  }, [isAuthenticated]);

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleStatusFilter = (status: string) => {
    setStatusFilter(status);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleDepartmentFilter = (department: string) => {
    setDepartmentFilter(department);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleSort = (sort: string) => {
    setSortBy(sort);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const handleAddSuccess = () => {
    setShowAddModal(false);
    setSuccessType('add');
    setSuccessCount(1);
    setShowSuccessModal(true);
    loadData();
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    setEditingSubmission(null);
    setSuccessType('edit');
    setSuccessCount(1);
    setShowSuccessModal(true);
    loadData();
  };

  const handleDeleteSuccess = (count: number) => {
    setShowDeleteModal(false);
    setSuccessType('delete');
    setSuccessCount(count);
    setShowSuccessModal(true);
    loadData();
  };

  const handlePrayerRequestClick = (prayerRequest: string, userName: string) => {
    setSelectedPrayerRequest({ text: prayerRequest, userName });
    setShowPrayerModal(true);
  };

  const exportToCSV = () => {
    if (submissions.length === 0) {
      alert('No data to export');
      return;
    }

    const headers = [
      'Name',
      'Complete Address', 
      'Contact',
      'Birthdate',
      'Attendees Status',
      'Date of Baptism',
      'Department',
      'Info Requested',
      'Prayer Request',
      'Date of Submission'
    ];

    const csvData = submissions.map(submission => [
      submission.name,
      submission.address,
      `${submission.phone} | ${submission.email}`,
      submission.birthdate,
      submission.attendeesStatus,
      submission.dateOfBaptism || '',
      submission.department || '',
      submission.infoRequested.join(', '),
      submission.prayerRequest.replace(/"/g, '""'),
      submission.dateOfSubmission
    ]);

    const csvContent = [
      headers.join(','),
      ...csvData.map(row => 
        row.map(cell => `"${cell}"`).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `upc-deparo-submissions-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isAuthenticated) {
    return <PasswordModal onAuthenticate={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center gap-4">
              <img 
                src="/images/logo1.png" 
                alt="UPC Deparo Church Logo" 
                className="h-12 w-12 object-contain"
              />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
                <p className="text-gray-600">UPC Deparo Church</p>
              </div>
            </div>
            
            {/* Connection Status */}
            <div className="flex items-center gap-2">
              {connectionStatus === 'connected' && (
                <div className="flex items-center gap-2 text-green-600">
                  <Wifi size={16} />
                  <span className="text-sm font-medium">Connected</span>
                </div>
              )}
              {connectionStatus === 'disconnected' && (
                <div className="flex items-center gap-2 text-red-600">
                  <WifiOff size={16} />
                  <span className="text-sm font-medium">Disconnected</span>
                </div>
              )}
              {connectionStatus === 'checking' && (
                <div className="flex items-center gap-2 text-yellow-600">
                  <RefreshCw size={16} className="animate-spin" />
                  <span className="text-sm font-medium">Checking...</span>
                </div>
              )}
              <button
                onClick={checkConnection}
                className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                title="Check connection"
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-blue-100">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Submissions</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.totalSubmissions}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-green-100">
                <UserPlus className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">First Time Guests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.firstTimeGuests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-teal-100">
                <UserCheck className="h-6 w-6 text-teal-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Regular Attenders</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.regularAttenders}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-purple-100">
                <Heart className="h-6 w-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Prayer Requests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.prayerRequests}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Actions Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors duration-200 text-sm font-medium"
            >
              <Plus size={16} />
              Add Information
            </button>
            <button
              onClick={() => setShowEditModal(true)}
              className="flex items-center gap-2 bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors duration-200 text-sm font-medium"
            >
              <Edit size={16} />
              Edit Information
            </button>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition-colors duration-200 text-sm font-medium"
            >
              <Trash2 size={16} />
              Delete Information
            </button>
          </div>
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors duration-200 text-sm font-medium"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>

        {/* Filters & Search */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search */}
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search by name, email, or phone..."
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Filters Row */}
            <div className="flex flex-wrap gap-3">
              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => handleStatusFilter(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                >
                  <option value="All">All attendees status</option>
                  <option value="1st Time Guest">1st Time Guest</option>
                  <option value="Regular Attender">Regular Attender</option>
                </select>
              </div>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => handleSort(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="submittedAt:desc">Newest First</option>
                <option value="submittedAt:asc">Oldest First</option>
                <option value="name:asc">Name A-Z</option>
                <option value="name:desc">Name Z-A</option>
              </select>

              {/* Department Filter */}
              <select
                value={departmentFilter}
                onChange={(e) => handleDepartmentFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="All Department">All Department</option>
                <option value="Apostolic Men's Department (AMD)">Apostolic Men's Department (AMD)</option>
                <option value="Ladies Ministries Department (LMD)">Ladies Ministries Department (LMD)</option>
                <option value="Youth Ministries Department (YMD)">Youth Ministries Department (YMD)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Connection Status Alert */}
        {connectionStatus === 'disconnected' && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
              <div>
                <h3 className="text-sm font-medium text-red-800">Backend Connection Lost</h3>
                <p className="text-sm text-red-700 mt-1">
                  Unable to connect to the backend server. Data may not be up to date.
                </p>
              </div>
              <button
                onClick={checkConnection}
                className="ml-auto flex items-center gap-2 bg-red-100 text-red-800 px-3 py-1 rounded-md hover:bg-red-200 transition-colors text-sm"
              >
                <RefreshCw size={14} />
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 table-fixed">
              <thead className="bg-gray-50">
                <tr>
                  <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="w-64 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Complete Address</th>
                  <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Birthdate</th>
                  <th className="w-36 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attendees Status</th>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Baptism</th>
                  <th className="w-40 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Department</th>
                  <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Info Requested</th>
                  <th className="w-64 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prayer Request</th>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Submission</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="px-6 py-12 text-center">
                      <div className="flex items-center justify-center">
                        <RefreshCw className="animate-spin h-6 w-6 text-gray-400 mr-2" />
                        <span className="text-gray-500">Loading...</span>
                      </div>
                    </td>
                  </tr>
                ) : submissions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-6 py-12 text-center text-gray-500">
                      No information found
                    </td>
                  </tr>
                ) : (
                  submissions.map((submission) => (
                    <tr key={submission.id} className="hover:bg-gray-50 transition-colors duration-150">
                      <td className="px-6 py-4 text-sm text-gray-900 table-cell-wrap">{submission.name}</td>
                      <td className="px-6 py-4 text-sm text-gray-900 table-cell-wrap">{submission.address}</td>
                      <td className="px-6 py-4 text-sm text-gray-900 table-cell-wrap">
                        <div>
                          <div>{submission.phone}</div>
                          <div className="text-gray-600">{submission.email}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">{submission.birthdate}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          submission.attendeesStatus === '1st Time Guest' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {submission.attendeesStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">{submission.dateOfBaptism || '—'}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{submission.department || '—'}</td>
                      <td className="px-6 py-4 text-sm text-gray-900 table-cell-wrap">
                        {submission.infoRequested.length > 0 ? submission.infoRequested.join(', ') : '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 table-cell-wrap">
                        {submission.prayerRequest ? (
                          <button
                            onClick={() => handlePrayerRequestClick(submission.prayerRequest, submission.name)}
                            className="text-purple-600 hover:text-purple-800 underline cursor-pointer line-clamp-2"
                          >
                            {submission.prayerRequest.length > 50 
                              ? `${submission.prayerRequest.substring(0, 50)}...` 
                              : submission.prayerRequest}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">{submission.dateOfSubmission}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="lg:hidden">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <RefreshCw className="animate-spin h-6 w-6 text-gray-400 mr-2" />
                <span className="text-gray-500">Loading...</span>
              </div>
            ) : submissions.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                No information found
              </div>
            ) : (
              <div className="p-4 space-y-4">
                {submissions.map((submission) => (
                  <div key={submission.id} className="mobile-table-card">
                    <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <h3 className="font-medium text-gray-900 text-sm">{submission.name}</h3>
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          submission.attendeesStatus === '1st Time Guest' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {submission.attendeesStatus}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 gap-2 text-xs">
                        <div><span className="font-medium text-gray-600">Address:</span> {submission.address}</div>
                        <div><span className="font-medium text-gray-600">Contact:</span> {submission.phone} | {submission.email}</div>
                        <div><span className="font-medium text-gray-600">Birthdate:</span> {submission.birthdate}</div>
                        <div><span className="font-medium text-gray-600">Date of Baptism:</span> {submission.dateOfBaptism || '—'}</div>
                        <div><span className="font-medium text-gray-600">Department:</span> {submission.department || '—'}</div>
                        <div><span className="font-medium text-gray-600">Info Requested:</span> {submission.infoRequested.length > 0 ? submission.infoRequested.join(', ') : '—'}</div>
                        <div>
                          <span className="font-medium text-gray-600">Prayer Request:</span> 
                          {submission.prayerRequest ? (
                            <button
                              onClick={() => handlePrayerRequestClick(submission.prayerRequest, submission.name)}
                              className="text-purple-600 hover:text-purple-800 underline cursor-pointer ml-1"
                            >
                              {submission.prayerRequest.length > 30 
                                ? `${submission.prayerRequest.substring(0, 30)}...` 
                                : submission.prayerRequest}
                            </button>
                          ) : (
                            ' —'
                          )}
                        </div>
                        <div><span className="font-medium text-gray-600">Date of Submission:</span> {submission.dateOfSubmission}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} results
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                >
                  <ChevronLeft size={16} />
                </button>
                
                <div className="flex gap-1">
                  {Array.from({ length: Math.min(5, pagination.pages) }, (_, i) => {
                    const page = i + 1;
                    return (
                      <button
                        key={page}
                        onClick={() => handlePageChange(page)}
                        className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                          pagination.page === page
                            ? 'bg-teal-500 text-white'
                            : 'border border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}
                </div>
                
                <button
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.pages}
                  className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <AddFormModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={handleAddSuccess}
      />
      
      <EditFormModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSuccess={handleEditSuccess}
        submissions={submissions}
        editingSubmission={editingSubmission}
        setEditingSubmission={setEditingSubmission}
      />
      
      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onSuccess={handleDeleteSuccess}
        submissions={submissions}
      />
      
      <PrayerRequestModal
        isOpen={showPrayerModal}
        onClose={() => setShowPrayerModal(false)}
        prayerRequest={selectedPrayerRequest.text}
        userName={selectedPrayerRequest.userName}
      />
      
      <AdminSuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        type={successType}
        count={successCount}
      />
    </div>
  );
};

export default AdminDashboard;