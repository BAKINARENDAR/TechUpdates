const todayKey = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
}).format(new Date());

await Job.findByIdAndUpdate(req.params.id, {
  $inc: { views: 1, [`dailyViews.${todayKey}`]: 1 }
});

router.put('/:id', checkAdmin, upload.single('image'), async (req, res) => {
  try {
    const updates = {
      title: req.body.title,
      company: req.body.company,
      location: req.body.location,
      content: req.body.content,
      applyLink: req.body.applyLink
    };

    if (req.file) {
      updates.companyImage = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    }

    const updated = await Job.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ message: 'Job not found' });
    }

    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Failed to update job' });
  }
});