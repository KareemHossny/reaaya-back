const supabase = require('../config/supabase');

function mapUser(row) {
  if (!row) return null;
  return {
    _id: row.id, name: row.name, email: row.email, age: row.age,
    role: row.role, authProvider: row.auth_provider,
    profileImage: row.profile_image, profileImagePublicId: row.profile_image_public_id,
    specialization: row.specialization_id, experienceYears: row.experience_years,
    phone: row.phone, isActive: row.is_active,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}

function mapAppointment(row) {
  if (!row) return null;
  return {
    _id: row.id, patient: row.patient_id, doctor: row.doctor_id,
    specialization: row.specialization_id, age: row.age,
    date: row.date, time: row.time, status: row.status,
    prescription: row.prescription, notes: row.notes,
    cancelledBy: row.cancelled_by, cancellationReason: row.cancellation_reason,
    completedAt: row.completed_at, createdAt: row.created_at, updatedAt: row.updated_at
  };
}

async function populateAppointment(app) {
  if (!app) return null;

  const { data: pat } = await supabase
    .from('users').select('id, name, email, age, phone, profile_image')
    .eq('id', app.patient).maybeSingle();
  app.patient = pat ? {
    _id: pat.id, name: pat.name, email: pat.email,
    age: pat.age, phone: pat.phone, profileImage: pat.profile_image
  } : null;

  const { data: doc } = await supabase
    .from('users').select('id, name')
    .eq('id', app.doctor).maybeSingle();
  app.doctor = doc ? { _id: doc.id, name: doc.name } : null;

  const { data: spec } = await supabase
    .from('specializations').select('id, name')
    .eq('id', app.specialization).maybeSingle();
  app.specialization = spec ? { _id: spec.id, name: spec.name } : null;

  return app;
}

const getDoctorProfile = async (req, res) => {
  try {
    const { data: doctor, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.user._id)
      .maybeSingle();

    if (error) throw error;
    const doc = mapUser(doctor);

    if (doc.specialization) {
      const { data: spec } = await supabase
        .from('specializations').select('id, name, description')
        .eq('id', doc.specialization).maybeSingle();
      if (spec) doc.specialization = { _id: spec.id, name: spec.name, description: spec.description };
    }

    res.json(doc);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const updateDoctorProfile = async (req, res) => {
  try {
    const { name, phone, specialization, experienceYears, profileImage } = req.body;

    if (experienceYears && (experienceYears < 0 || experienceYears > 60)) {
      return res.status(400).json({ success: false, message: 'سنوات الخبرة يجب أن تكون بين 0 و 60 سنة' });
    }

    if (specialization) {
      const { data: specExists } = await supabase
        .from('specializations').select('id').eq('id', specialization).maybeSingle();
      if (!specExists) {
        return res.status(404).json({ success: false, message: 'التخصص غير موجود' });
      }
    }

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (experienceYears !== undefined) updateData.experience_years = experienceYears;
    if (specialization !== undefined) updateData.specialization_id = specialization;
    if (profileImage !== undefined) updateData.profile_image = profileImage;

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ success: false, message: 'لم يتم إرسال أي بيانات للتحديث' });
    }

    const { data, error } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', req.user._id)
      .select()
      .single();

    if (error) throw error;
    const doc = mapUser(data);

    if (doc.specialization) {
      const { data: spec } = await supabase
        .from('specializations').select('id, name, description')
        .eq('id', doc.specialization).maybeSingle();
      if (spec) doc.specialization = { _id: spec.id, name: spec.name, description: spec.description };
    }

    res.json({ success: true, message: 'تم تحديث الملف الشخصي بنجاح', data: doc });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getDoctorAppointments = async (req, res) => {
  try {
    const doctorId = req.user._id;
    const { date, status } = req.query;

    let query = supabase.from('appointments').select('*').eq('doctor_id', doctorId);

    if (date) {
      query = query.eq('date', date);
    }

    if (status) {
      query = query.eq('status', status);
    }

    const { data: appointments, error } = await query
      .order('date', { ascending: true })
      .order('time', { ascending: true });

    if (error) throw error;

    const data = await Promise.all((appointments || []).map(a => populateAppointment(mapAppointment(a))));

    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAppointmentDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: appointment, error } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', id)
      .eq('doctor_id', req.user._id)
      .maybeSingle();

    if (error) throw error;
    if (!appointment) {
      return res.status(404).json({ message: 'الموعد غير موجود' });
    }

    const app = mapAppointment(appointment);
    const result = await populateAppointment(app);

    // Re-fetch patient with more fields
    const { data: pat } = await supabase
      .from('users').select('id, name, email, phone, age')
      .eq('id', appointment.patient_id).maybeSingle();
    result.patient = pat ? { _id: pat.id, name: pat.name, email: pat.email, phone: pat.phone, age: pat.age } : null;

    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const cancelAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;

    const { data: appointment, error: fetchError } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', id)
      .eq('doctor_id', req.user._id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!appointment) {
      return res.status(404).json({ message: 'الموعد غير موجود' });
    }

    if (appointment.status === 'cancelled') {
      return res.status(400).json({ message: 'هذا الموعد ملغي بالفعل' });
    }

    const { data, error } = await supabase
      .from('appointments')
      .update({
        status: 'cancelled',
        cancelled_by: req.user._id,
        cancellation_reason: cancellationReason
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    const app = mapAppointment(data);
    await populateAppointment(app);

    res.json({ message: 'تم إلغاء الموعد بنجاح', appointment: app });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const completeAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const { prescription, notes } = req.body;

    const { data: appointment, error: fetchError } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', id)
      .eq('doctor_id', req.user._id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!appointment) {
      return res.status(404).json({ message: 'الموعد غير موجود' });
    }

    if (appointment.status === 'completed') {
      return res.status(400).json({ message: 'هذا الموعد مكتمل بالفعل' });
    }

    if (appointment.status === 'cancelled') {
      return res.status(400).json({ message: 'لا يمكن إكمال موعد ملغي' });
    }

    const { data, error } = await supabase
      .from('appointments')
      .update({
        status: 'completed',
        prescription,
        notes,
        completed_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    const app = mapAppointment(data);
    await populateAppointment(app);

    // Re-fetch with full patient info
    const { data: pat } = await supabase
      .from('users').select('id, name, email, phone')
      .eq('id', appointment.patient_id).maybeSingle();
    app.patient = pat ? { _id: pat.id, name: pat.name, email: pat.email, phone: pat.phone } : null;

    // Re-fetch doctor with specialization
    const { data: doc } = await supabase
      .from('users').select('id, name')
      .eq('id', appointment.doctor_id).maybeSingle();
    app.doctor = doc ? { _id: doc.id, name: doc.name } : null;

    res.json({ message: 'تم تحديث حالة الموعد بنجاح وإضافة الروشتة', appointment: app });
  } catch (error) {
    console.error('Error completing appointment:', error);
    res.status(400).json({ message: error.message });
  }
};

const getDoctorStats = async (req, res) => {
  try {
    const doctorId = req.user._id;

    const { count: totalAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('doctor_id', doctorId);

    const { count: scheduledAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('doctor_id', doctorId).eq('status', 'scheduled');

    const { count: completedAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('doctor_id', doctorId).eq('status', 'completed');

    const { count: cancelledAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('doctor_id', doctorId).eq('status', 'cancelled');

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayStr = today.toISOString().split('T')[0];

    const { count: todayAppts } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('doctor_id', doctorId)
      .eq('date', todayStr)
      .eq('status', 'scheduled');

    res.json({
      totalAppointments: totalAppointments || 0,
      scheduledAppointments: scheduledAppointments || 0,
      completedAppointments: completedAppointments || 0,
      cancelledAppointments: cancelledAppointments || 0,
      todayAppointments: todayAppts || 0
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = {
  updateDoctorProfile, getDoctorAppointments, cancelAppointment,
  getDoctorStats, getDoctorProfile, completeAppointment, getAppointmentDetails
};
